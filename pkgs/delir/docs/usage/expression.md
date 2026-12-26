# エクスプレッション

クリップやエフェクトのパラメータの値を、JavaScriptの式で決められます。TypeScriptの型も書けます。

![式のエディター](/docs/expression.webp)

## 開き方

パラメータの`ƒ`のアイコンを押すか、パラメータを右クリックして「エクスプレッションを編集」を選びます。

- 入力中に候補が出ます。`Ctrl+Space`でも出せます。
- 「保存」か`Command+Enter`、`Ctrl+Enter`で反映します。
- 式を空にして保存すると、式が外れます。

## 書き方

最後に計算した値が、パラメータの値になります。

```javascript
const progress = thisComp.time / thisComp.duration
progress * 100
```

- 値が`undefined`のときは、元の値のままになります。
- 失敗した式があると、そのパラメータの行が赤くなります。
- ブラウザーの機能は使えません。`document`や`fetch`は`undefined`になります。

## 例

クリップの先頭から1秒で100まで増やします。

```javascript
Math.min(thisClip.time, 1) * 100
```

キーフレームの値に、揺れを足します。

```javascript
currentValue + Math.sin(thisClip.time * 10) * 5
```

色のパラメータを、時間で変えます。

```javascript
new ColorRGB(255 * (thisComp.time / thisComp.duration), 0, 128)
```

## 使える変数

### `currentValue`

式を適用する前の、このパラメータの値です。

### `thisComp`

今のコンポジションです。

| 名前 | 型 | 内容 |
|---|---|---|
| `width` | `number` | 幅。単位はpx |
| `height` | `number` | 高さ。単位はpx |
| `time` | `number` | コンポジションの先頭からの秒数 |
| `frame` | `number` | コンポジションの先頭からのフレーム数 |
| `duration` | `number` | 長さ。単位は秒 |
| `durationFrames` | `number` | 長さ。単位はフレーム |
| `audioBuffer` | `Float32Array[] \| null` | 今の位置の音声。チャンネルごとに1つ入る |

`audioBuffer`は実験的な機能です。長さや内容は、今後変わることがあります。

### `thisClip`

式を付けたクリップです。

| 名前 | 型 | 内容 |
|---|---|---|
| `time` | `number` | クリップの先頭からの秒数 |
| `frame` | `number` | クリップの先頭からのフレーム数 |
| `params` | オブジェクト | クリップのパラメータ。式を適用する前の値 |
| `effect(名前)` | 関数 | クリップに付けたエフェクトを取り出す |

### `thisClip.effect()`

エフェクトには名前を付けられます。パラメータの一覧で、エフェクトの名前をクリックして変えます。その名前を渡すと、エフェクトのパラメータを読めます。

![名前を付けたエフェクト](/docs/effect-name.webp)

```javascript
thisClip.effect('Color').params.value.red
```

値だけを持つ「Numeric slider」と「Color slider」は、この使い方のためのエフェクトです。1つの値を、複数の式から使えます。

### `ColorRGB`と`ColorRGBA`

色の値です。赤、緑、青は0から255、アルファは0から1で表します。

```javascript
new ColorRGB(255, 128, 0)
new ColorRGBA(255, 128, 0, 0.5)
```

`red`、`green`、`blue`、`alpha`で、それぞれの値を読めます。

### `console`

`console.log()`で、開発者ツールに値を出せます。

パラメータの名前は、パラメータを右クリックして「パラメータ名をコピー」で確かめられます。
