# プラグインを作る

プラグインでは、クリップの映像を加工するエフェクトを作れます。ここでは、色を反転するエフェクトを作ります。

プラグインを読み込めるのは、デスクトップ版だけです。

## 1. フォルダーを作る

好きな場所に`invert`というフォルダーを作り、2つのファイルを置きます。ビルドは要りません。

`package.json`

```json
{
  "name": "my-invert",
  "version": "1.0.0",
  "main": "index.js",
  "engines": { "@delirvfx/core2": "0.13.x" },
  "delir": {
    "name": "色の反転",
    "type": "post-effect",
    "runtime": "webgpu",
    "abi": 1
  }
}
```

`index.js`

```javascript
const { GPUEffectBase, Type } = require('@delirvfx/core2/plugin')

const SHADER = `
struct Uniforms { amount: f32 }
@group(1) @binding(0) var<uniform> uniforms: Uniforms;

@fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4f {
  let color = textureSample(delirInput, delirNearestSampler, input.texCoord);
  return vec4f(mix(color.rgb, color.a - color.rgb, uniforms.amount), color.a);
}`

module.exports = class Invert extends GPUEffectBase {
  static provideParameters() {
    return Type.float('amount', { label: '強さ', defaultValue: () => 100 })
  }

  initialize(host) {
    this.pass = host.compileFullscreenPass({ label: 'Invert', wgsl: SHADER })
  }

  render(context) {
    this.pass.draw(context, {
      input: context.source,
      output: context.target,
      uniforms: { amount: context.parameters.amount / 100 },
    })
  }
}
```

## 2. 開発中のプラグインとして登録する

1. `Delir`メニューから「環境設定」を開きます。
2. 「開発」の「プラグイン」を選びます。
3. 「追加」を押し、`package.json`があるフォルダーを選びます。

登録したフォルダーは見張られます。ファイルを書き換えると、プラグインが自動で読み込み直されます。

## 3. 使う

クリップのパラメータの「エフェクトを追加」に「色の反転」が出ます。

## TypeScriptや他のパッケージを使う

プラグインは、CommonJSの1つのファイルとして読み込まれます。`require()`で読めるのは`@delirvfx/core2/plugin`だけです。TypeScriptや他のパッケージを使うときは、esbuildなどで1つのファイルにまとめます。

```bash
npx esbuild index.ts --bundle --format=cjs --outfile=index.js --external:@delirvfx/core2/plugin
```

`@delirvfx/core2`はnpmで公開していません。型を使うときは、[Delirのリポジトリ](https://github.com/delirvfx/delir)を手元に置いて開発してください。

## 次に読むもの

- [package.json](/docs/plugin/package-json): 書く項目の説明
- [パラメータ](/docs/plugin/parameters): エフェクトの設定項目の作り方
- [WebGPUで描く](/docs/plugin/webgpu): 新しく作るときに勧める方法
- [CanvasやWebGLで描く](/docs/plugin/canvas): Canvas 2DやGLSLを使う方法
