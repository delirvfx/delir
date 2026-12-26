# WebGPUで描く

`GPUEffectBase`を元にして、WGSLのシェーダーで映像を加工します。`package.json`には`"runtime": "webgpu"`と`"abi": 1`を書きます。

動く例は[プラグインを作る](/docs/plugin/getting-started)にあります。

## メソッド

| 名前 | 呼ばれるとき |
|---|---|
| `initialize(host)` | 最初に1回。シェーダーを準備する |
| `render(context)` | フレームごと。`context.target`に結果を描く |
| `requiredFrames(input)` | フレームごと。別のフレームの映像が要るときだけ書く |

`render()`を書かないと、映像を変えずにパラメータだけを持つエフェクトになります。

## シェーダー

`host.compileFullscreenPass()`に、画素の色を決める`fragmentMain`を渡します。

```wgsl
struct Uniforms { amount: f32 }
@group(1) @binding(0) var<uniform> uniforms: Uniforms;

@fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4f {
  let color = textureSample(delirInput, delirNearestSampler, input.texCoord);
  return color * uniforms.amount;
}
```

- `uniforms`には、`draw()`で渡した値が名前で入ります。渡さなかった値は0になります。
- 色は、アルファを掛けた値です。元の色が要るときは、`color.rgb`を`color.a`で割ります。

### 最初から使えるもの

| 名前 | 内容 |
|---|---|
| `delirInput` | 入力の映像 |
| `delirLinearSampler` | なめらかに読むサンプラー |
| `delirNearestSampler` | 画素をそのまま読むサンプラー |
| `VertexOutput` | `position`と`texCoord`を持つ構造体 |
| `delirFrame.sourceSize` | 入力の大きさ |
| `delirFrame.outputSize` | 出力の大きさ |
| `delirFrame.compositionSize` | コンポジションの大きさ |
| `delirFrame.frameOnClip` | クリップの先頭からのフレーム数 |
| `delirFrame.timeOnClip` | クリップの先頭からの秒数 |
| `delirUvToComposition(uv)` | 0から1の位置を、コンポジションの画素の位置に変える |
| `delirCompositionToUv(point)` | その逆 |
| `delirFragToComposition(position)` | `VertexOutput`の`position`を、コンポジションの画素の位置に変える |

`@group(0)`と`@group(3)`は、Delirが使います。エフェクトでは使えません。

## `render()`に渡されるもの

| 名前 | 内容 |
|---|---|
| `source` | 加工する前の映像 |
| `target` | 結果を描く先 |
| `parameters` | 今のフレームの[パラメータ](/docs/plugin/parameters) |
| `frames` | `requiredFrames()`で頼んだ映像。クリップ上のフレーム番号で取り出す |
| `width`、`height` | コンポジションの大きさ |
| `frameOnClip`、`timeOnClip` | クリップの先頭からのフレーム数と秒数 |
| `createTexture(width, height)` | そのフレームの間だけ使えるテクスチャを作る |
| `encoder` | 命令を記録する先。`submit()`は呼ばない |

## 何段階かに分けて描く

`createTexture()`で途中の結果を置く場所を作り、`draw()`を続けて呼びます。1回の`draw()`で、同じテクスチャを入力と出力の両方には使えません。

```javascript
render(context) {
  const work = context.createTexture(context.width, context.height)
  this.horizontal.draw(context, { input: context.source, output: work })
  this.vertical.draw(context, { input: work, output: context.target })
}
```

## 別のフレームの映像を使う

フレームは順番どおりに描かれるとは限りません。前のフレームの映像を、エフェクトの中にためておくことはできません。必要なフレームは`requiredFrames()`で頼みます。

クリップの先頭のフレームで止めるエフェクトは、次のように書けます。

```javascript
requiredFrames() {
  return [0]
}

render(context) {
  this.pass.draw(context, { input: context.frames.get(0), output: context.target })
}
```
