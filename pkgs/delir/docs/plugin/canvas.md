# CanvasやWebGLで描く

`PostEffectBase`を元にして、Canvas 2DやGLSLのシェーダーで映像を加工します。新しく作るなら、速く動く[WebGPU](/docs/plugin/webgpu)を勧めます。

`package.json`には`"runtime": "worker"`と書きます。`document`などページの機能が要るときだけ省きます。

## メソッド

| 名前 | 呼ばれるとき |
|---|---|
| `async initialize(context)` | 最初に1回。シェーダーや画像を準備する |
| `async render(context)` | フレームごと。`context.destCanvas`に結果を描く |

両方とも必須です。

## Canvas 2Dで描く

`destCanvas`には、加工する前の映像が入っています。その上に描き足せます。

```javascript
const { PostEffectBase, Type, Values } = require('@delirvfx/core2/plugin')

module.exports = class Border extends PostEffectBase {
  static provideParameters() {
    return Type.float('size', { label: '太さ', defaultValue: () => 10 }).colorRgb('color', {
      label: '色',
      defaultValue: () => new Values.ColorRGB(255, 255, 255),
    })
  }

  async initialize() {}

  async render({ destCanvas, width, height, parameters }) {
    const canvas = destCanvas.getContext('2d')
    canvas.strokeStyle = parameters.color.toCSSColor()
    canvas.lineWidth = parameters.size
    canvas.strokeRect(0, 0, width, height)
  }
}
```

## WebGLで描く

`context.gl`は、GLSLのシェーダーを映像にかけるための道具です。

```javascript
const { PostEffectBase, Type } = require('@delirvfx/core2/plugin')

const SHADER = `
precision mediump float;
uniform sampler2D source;
uniform float amount;
varying vec2 vTexCoord;

void main(void) {
  gl_FragColor = texture2D(source, vTexCoord) * amount;
}`

module.exports = class Fade extends PostEffectBase {
  static provideParameters() {
    return Type.float('amount', { label: '濃さ', defaultValue: () => 100 })
  }

  async initialize({ gl }) {
    this.program = gl.getProgram(SHADER)
  }

  async render({ gl, srcCanvas, destCanvas, parameters }) {
    gl.applyProgram(this.program, { amount: gl.uni1f(parameters.amount / 100) }, srcCanvas, destCanvas)
  }
}
```

uniformの値は、`gl.uni1f()`や`gl.uni3f()`で作ります。WebGLの`gl.uniform1f()`などの、`uniform`を`uni`に縮めた名前です。行列は`gl.uniMatrix4fv()`のように書きます。

次の変数は、Delirが値を入れます。

| 場所 | 種類 | 型 | 名前 | 内容 |
|---|---|---|---|---|
| フラグメントシェーダー | `uniform` | `sampler2D` | `source` | 加工する前の映像 |
| フラグメントシェーダー | `varying` | `vec2` | `vTexCoord` | 映像の中の位置 |
| 頂点シェーダー | `attribute` | `vec2` | `position` | 頂点の位置 |
| 頂点シェーダー | `attribute` | `vec2` | `coord` | テクスチャの位置 |

`gl.getProgram()`の2つ目の引数に、頂点シェーダーを渡せます。省くと標準のものを使います。

## WebGL Shaderエフェクト

プラグインを作らなくても、最初から入っている「WebGL Shader」でGLSLを試せます。シェーダーを「Fragment shader」に、uniformの値を「Uniforms」に書きます。

「Uniforms」では、[式と同じ変数](/docs/usage/expression)と`gl`が使えます。最後に、uniformの名前と値のオブジェクトを書きます。

```javascript
;({
  time: gl.uni1f(thisClip.time),
})
```
