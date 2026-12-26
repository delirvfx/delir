# p5.jsクリップ

p5.jsのコードを書いて、映像を描くクリップです。p5.jsは2系を使っています。

p5.jsそのものの書き方は、[p5.jsの公式サイト](https://p5js.org/)を見てください。

## 書き方

パラメータの「Sketch」の「編集」を押すと、エディターが開きます。

```javascript
function setup() {
  noStroke()
}

function draw() {
  clear()
  fill(26, 197, 255)
  circle(width / 2, height / 2 + sin(thisClip.time * 2) * 100, 80)
}
```

- `createCanvas()`は要りません。コンポジションと同じ大きさのキャンバスが用意されます。
- `setup()`と`draw()`には`async`を付けられます。
- 途中のフレームへ移動しても、クリップの先頭から順に描いた結果になります。そのため、変数に状態をためても結果は変わりません。
- `random()`と`noise()`は、毎回同じ値を返します。書き出すたびに映像が変わることはありません。

## 式と同じ変数を使う

[エクスプレッション](/docs/usage/expression)の`thisComp`と`thisClip`が使えます。`currentValue`は使えません。

## 画像を読み込む

プロジェクトに追加した画像を、`loadImage()`で読み込めます。

1. 「ファイル」の画像を右クリックし、「アセットのURIをコピー」を選びます。
2. コピーした`delir:`で始まる文字列を、`loadImage()`に渡します。

```javascript
let picture

async function setup() {
  picture = await loadImage('delir:コピーした文字列')
}

function draw() {
  clear()
  image(picture, 0, 0)
}
```

`await`を付けない、p5.js 1系の書き方でも動きます。

## できないこと

- マウスやキーボードの入力を受け取る
- ボタンや動画など、ページの要素を使う
- 音を鳴らす
- 他のクリップの映像を読む
