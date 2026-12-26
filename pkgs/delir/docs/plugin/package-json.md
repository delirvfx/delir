# package.json

プラグインのフォルダーには、`package.json`が要ります。

```json
{
  "name": "my-effect",
  "version": "1.0.0",
  "main": "index.js",
  "engines": { "@delirvfx/core2": "0.13.x" },
  "delir": {
    "name": "エフェクトの表示名",
    "type": "post-effect",
    "runtime": "webgpu",
    "abi": 1
  }
}
```

| 項目 | 必須 | 内容 |
|---|---|---|
| `name` | はい | プラグインのID。他のプラグインと重ならない名前にする |
| `version` | はい | プラグインのバージョン。[セマンティックバージョニング](https://semver.org/lang/ja/)の形で書く |
| `main` | | 読み込むファイル。省くと`index.js`になる |
| `engines` | はい | 動くエンジンのバージョン |
| `delir.name` | はい | 画面に出る名前 |
| `delir.type` | はい | `post-effect`と書く |
| `delir.runtime` | | エフェクトを動かす場所 |
| `delir.abi` | `webgpu`のとき | WebGPU用の仕様の版。今は`1` |

`name`はプロジェクトのファイルに保存されます。公開した後に変えると、既存のプロジェクトからエフェクトが見つからなくなります。

## `engines`

`@delirvfx/core2`のバージョンを書きます。アプリのバージョンではありません。今のバージョンは、「Delirについて」の画面で確かめられます。

`@delirvfx/core`と書かれた古いプラグインは、`0.12.0`に対応していれば動きます。

## `delir.runtime`

| 値 | 動く場所 | 元にするクラス |
|---|---|---|
| `webgpu` | 描画用のworker | [`GPUEffectBase`](/docs/plugin/webgpu) |
| `worker` | 描画用のworker | [`PostEffectBase`](/docs/plugin/canvas) |
| 省略 | 画面と同じスレッド | [`PostEffectBase`](/docs/plugin/canvas) |

- `webgpu`が一番速く動きます。
- `worker`では、`document`などページの機能を使えません。
- 省略すると、画像の受け渡しが増えるので遅くなります。古いプラグインを動かすための形です。
