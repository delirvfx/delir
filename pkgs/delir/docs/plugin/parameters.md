# パラメータ

エフェクトの設定項目は、`static provideParameters()`で決めます。

```javascript
const { Type, Values } = require('@delirvfx/core2/plugin')

static provideParameters() {
  return Type.float('opacity', { label: '不透明度', defaultValue: () => 100 })
    .bool('visible', { label: '表示', defaultValue: () => true })
    .colorRgb('color', { label: '色', defaultValue: () => new Values.ColorRGB(255, 0, 0) })
    .enum('mode', { label: 'モード', selection: ['normal', 'multiply'], defaultValue: () => 'normal' })
    .asset('image', { label: '画像', extensions: ['png', 'jpg'] })
}
```

描くときは、`context.parameters`に今のフレームの値が入っています。

## 種類

| 書き方 | 値 | アニメーション |
|---|---|---|
| `Type.number()` | 数 | できる |
| `Type.float()` | 数 | できる |
| `Type.bool()` | 真偽値 | できる |
| `Type.string()` | 文字列 | できる |
| `Type.colorRgb()` | `ColorRGB` | できる |
| `Type.colorRgba()` | `ColorRGBA` | できる |
| `Type.enum()` | `selection`の中の文字列 | できない |
| `Type.asset()` | 素材か`null` | できない |
| `Type.code()` | `language`と`code`を持つオブジェクト | できない |

## 設定

| 名前 | 内容 |
|---|---|
| `label` | 画面に出る名前。必須 |
| `defaultValue` | 初期値を返す関数 |
| `animatable` | `false`にすると、キーフレームを付けられなくする |
| `selection` | `enum`の選択肢 |
| `extensions` | `asset`で選べるファイルの拡張子。必須 |
| `langType` | `code`の言語。`glsl`など。必須 |

## 値の扱い

- 色は、赤、緑、青が0から255、アルファが0から1です。シェーダーに渡すときは、255で割ります。
- 素材は、`path`にファイルのURLが入っています。選ばれていないときは`null`です。

## TypeScriptの型

`ParamType`に、値の型があります。

```typescript
import { type ParamType } from '@delirvfx/core2/plugin'

interface Params {
  opacity: ParamType.Float
  visible: ParamType.Bool
  color: ParamType.ColorRGB
  mode: ParamType.Enum
  image: ParamType.Asset
}
```

`class MyEffect extends GPUEffectBase<Params>`のように渡すと、`context.parameters`に型が付きます。
