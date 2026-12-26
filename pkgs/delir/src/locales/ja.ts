import { Platform } from '@/utils/platform'

export const ja = {
  propertyInput: {
    ok: `更新`,
    okWithShortcutKey: `更新 (${Platform.cmdOrCtrl}+Enter)`,
    discard: 'キャンセル',
    noAssets: '利用可能なアセットはありません',
  },
  editor: {
    saved: '保存しました！',
    letsSave: `そろそろプロジェクトを保存しましょう (${Platform.cmdOrCtrl}+S)`,
    autoSaved: 'プロジェクトを自動保存しました ({{fileName}})',
    packageExporting: 'プロジェクトパッケージを作成中です',
    packageExportCompleted: 'プロジェクトパッケージを保存しました',
    openFailed: 'プロジェクトを開けませんでした',
    missingAssets: {
      title: '読み込めない素材が{{count}}個あります',
      message: '「ファイル」の一覧で素材を右クリックし、「ファイルを変更」で選び直してください',
    },
  },
  renderer: {
    renderingFailed: {
      title: 'レンダリングに失敗しました',
    },
  },
  aboutModal: {
    licenses: {
      title: 'Delirの開発に利用されているオープンソースライブラリです 🙏',
    },
    close: '閉じる',
  },
  compositionSettingModal: {
    createTitle: '新しいコンポジション',
    settingTitle: 'コンポジションの設定',
    lockAspectRatio: '縦横比を固定',
    swapSize: '幅と高さを入れ替える',
    fields: {
      compositionName: '名前',
      frameSize: '画面サイズ',
      width: '幅(px)',
      height: '高さ(px)',
      backgroundColor: '背景色',
      framerate: 'フレームレート(fps)',
      durationSec: '長さ(秒)',
      samplingRate: '音声のサンプリングレート',
      audioChannels: '音声のチャンネル',
    },
    values: {
      frames: '{{count}}フレーム',
      frameSize: {
        fullHD: 'フルHD',
        hd: 'HD',
        uhd4k: '4K',
        vertical: '縦動画',
        square: '正方形',
        custom: 'カスタム',
      },
      audioChannels: {
        stereo: 'ステレオ(2ch)',
        mono: 'モノラル(1ch)',
      },
    },
    cancel: 'キャンセル',
    apply: '適用',
    create: '作成',
  },
  importPackModal: {
    title: 'プロジェクトパッケージを開く',
    importing: '開くパッケージファイルを選択 (.delirpp)',
    extracting: '展開先フォルダを選択',
    buttons: {
      continue: '開く',
      cancel: 'キャンセル',
    },
    errors: {
      requireImportFile: 'パッケージファイルを選択してください',
      requireExportDir: '展開先フォルダを選択',
    },
  },
  renderingSettingModal: {
    title: 'レンダリング',
    cancel: 'キャンセル',
    startRendering: 'レンダリングを開始',
    encodingPreset: 'プリセット',
    saveTo: '保存先',
    saveToPlaceholder: 'クリックしてファイル選択',
    advancedOptions: '詳細設定',
    bitrate: 'ビットレート',
    format: 'ファイル形式',
    videoCodec: 'ビデオコーデック',
    useAlpha: 'アルファチャンネル（透過）を有効にする（コーデックが対応している場合のみ）',
    audioCodec: 'オーディオコーデック',
    errors: {
      destRequired: '保存先を選択してください',
    },
  },
  menu: {
    appMenu: {
      home: 'ホームを表示',
      about: 'Delirについて',
      documents: 'ドキュメント',
      preference: '環境設定',
      openPluginDir: 'プラグインディレクトリを開く',
      quit: 'Delirを終了',
    },
    file: {
      label: 'ファイル',
      newProject: '新規プロジェクト',
      openProject: 'プロジェクトを開く',
      save: '保存',
      saveAs: '別名で保存',
      importProjectPack: 'プロジェクトパッケージを開く',
      exportProjectPack: 'プロジェクトをパッケージに保存',
      rendering: 'レンダリング',
    },
    edit: {
      label: '編集',
      undo: '元に戻す',
      redo: 'やり直し',
      cut: '切り取り',
      copy: 'コピー',
      paste: '貼り付け',
      selectAll: 'すべて選択',
    },
    preview: {
      label: 'プレビュー',
      play: '再生',
      pause: '停止',
    },
    develop: {
      label: '開発',
      reload: 'リロード',
      toggleDevTool: '開発者ツールの切り替え',
    },
    help: {
      label: 'ヘルプ',
    },
    modals: {
      unsavedChangesLost: '今のプロジェクトで保存していない変更は失われます。',
      saveAs: {
        title: '新しいファイルに保存',
        save: '保存',
      },
      exportProject: {
        title: 'プロジェクトパッケージを保存',
        save: '保存',
      },
      openProject: {
        title: 'プロジェクトを開く',
        confirm: '別のプロジェクトを開きますか？',
        continue: '保存せずに開く',
        cancel: 'キャンセル',
      },
      newProject: {
        confirm: '新しいプロジェクトを作りますか？',
        continue: '保存せずに作る',
        cancel: 'キャンセル',
      },
    },
  },
  assetsView: {
    compositions: {
      title: 'コンポジション',
      namePlaceHolder: '名称未設定コンポジション',
      contextMenu: {
        create: '新規コンポジション',
        rename: '名前を変更',
        remove: '削除',
        preference: '設定',
      },
    },
    assets: {
      title: 'ファイル',
      namePlaceHolder: '名称未設定ファイル',
      empty: 'ファイルをここにドロップして追加',
      missing: 'ファイルを読み込めません',
      contextMenu: {
        rename: '名前を変更',
        replace: 'ファイルを変更',
        remove: '削除',
        copyAssetURI: 'アセットのURIをコピー',
      },
    },
  },
  keyframeEditor: {
    contextMenu: {
      expression: 'エクスプレッションを編集',
      copyParamName: 'パラメータ名をコピー',
      copyReferenceName: 'エフェクト名をコピー',
      effect: 'エフェクトを追加',
      pluginUnavailable: '利用可能なポストエフェクトがありません',
      removeEffect: 'エフェクトを削除',
    },
    pluginMissing: '不明なプラグイン: {{processorId}}',
    editScriptParam: '編集',
    save: '保存',
    curve: 'カーブ',
    closeCurve: 'カーブを閉じる',
    selectParam: 'パラメータを選ぶとカーブを編集できます',
    notAnimatable: 'このパラメータはアニメーションできません',
    previousKeyframe: '前のキーフレームへ',
    toggleKeyframe: 'キーフレームを追加・削除',
    nextKeyframe: '次のキーフレームへ',
    easing: {
      linear: '直線',
      smooth: 'なめらか',
      accelerate: '徐々に加速',
      decelerate: '徐々に減速',
      overshoot: '行き過ぎる',
      bounce: '跳ねる',
      hold: '停止',
      custom: 'カスタム',
      applyToAll: '全区間に適用',
      needsKeyframes: 'キーフレームを2つ以上打つと動きを選べます',
      selectSection: 'キーフレームの間をクリックすると動きを選べます',
      notInterpolated: 'このパラメータはキーフレームの位置で値が切り替わります',
    },
  },
  navigationView: {
    preview: 'プレビュー (スペースキー)',
    rendering: 'レンダリング',
  },
  notifications: {
    userCodeError: 'スクリプト内でエラーが発生しました',
    effectSkipped: 'エフェクトが失敗したので、外して表示しています',
  },
  preference: {
    sidebar: {
      app: 'アプリ',
      general: '一般',
      renderer: 'レンダラー',
      rendererGeneral: '一般',
      devel: '開発',
      develPlugin: 'プラグイン',
    },
    general: {
      title: '一般',
      language: '言語',
    },
    rendererGeneral: {
      title: 'レンダリング / 一般',
      ignoreMissingEffect: '行方不明のエフェクトを無視する',
      ignoreMissingEffectDesc: 'エフェクトのインストール漏れを警告されたい場合はチェックを外してください',
    },
    close: '閉じる (Esc)',
  },
  pluginPreference: {
    title: 'プラグイン',
    watchesTitle: '更新監視中のプラグイン',
    remove: '削除',
    add: '追加',
    noEntry: '変更監視中のプラグインはありません',
  },
  volumeControl: {
    volume: 'プレビューの音量',
    mute: 'ミュート',
    unmute: 'ミュート解除',
  },
  renderingWaiter: {
    step: {
      started: 'レンダリングを開始しました',
      rendering: 'レンダリング中… {{progression}}%',
      encoding: 'エンコード中…',
      completed: '完了しました',
    },
    close: '閉じる',
  },
  timeline: {
    placeHolder: {
      layerName: 'レイヤー',
    },
    layers: 'レイヤー',
    snapping: '吸着',
    curve: 'カーブ',
    errors: {
      compositionNotSelected: '落ち着いて。まだどのコンポジションを編集するか決めてない。',
    },
  },
  gradations: {
    contextMenu: {
      seekToHead: '先頭へシーク',
    },
  },
  layer: {
    contextMenu: {
      createClip: 'クリップを作成',
      addLayerHere: 'ここにレイヤーを追加',
    },
    renderers: {
      audio: 'オーディオ',
      video: 'ムービー',
      image: '画像',
      text: 'テキスト',
      adjustment: '調整クリップ',
      p5js: 'p5.js スクリプト',
      solid: '平面',
    },
  },
  layerLabel: {
    contextMenu: {
      addLayerHere: 'ここにレイヤーを追加',
      removeLayer: 'レイヤーを削除',
      renameLayer: 'レイヤー名を変更 (Enter)',
    },
  },
  clip: {
    contextMenu: {
      seekToHeadOfClip: 'クリップの先頭にシーク',
      seekToTailOfClip: 'クリップの後ろにシーク',
      effect: 'エフェクト',
      remove: '削除',
      pluginUnavailable: '利用可能なポストエフェクトがありません',
    },
  },
  home: {
    create: '作る',
    open: '開く',
    close: '閉じる',
  },
}
