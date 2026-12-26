import { Platform } from '@/utils/platform'

export const en = {
  propertyInput: {
    ok: `Change`,
    okWithShortcutKey: `Change (${Platform.cmdOrCtrl}+Enter)`,
    discard: 'Cancel',
    noAssets: 'No usable assets',
  },
  editor: {
    saved: 'Project saved.',
    letsSave: `Let's save the project soon. (${Platform.cmdOrCtrl}+S)`,
    autoSaved: 'Project auto saved. ({{fileName}})',
    packageExporting: 'Project package saving now in progressing',
    packageExportCompleted: 'Project package saving completed',
    openFailed: 'Failed to open the project',
    missingAssets: {
      title: '{{count}} assets could not be loaded',
      message: 'Right-click them in the list of assets, and choose the files again with "Change file"',
    },
  },
  renderer: {
    renderingFailed: {
      title: 'Failed to rendering',
    },
  },
  aboutModal: {
    licenses: {
      title: 'Threse are the open source libraries use to make Delir 🙏',
    },
    close: 'Close',
  },
  compositionSettingModal: {
    createTitle: 'New composition',
    settingTitle: 'Composition settings',
    lockAspectRatio: 'Lock aspect ratio',
    swapSize: 'Swap width and height',
    fields: {
      compositionName: 'Name',
      frameSize: 'Frame size',
      width: 'Width (px)',
      height: 'Height (px)',
      backgroundColor: 'Background color',
      framerate: 'Frame rate (fps)',
      durationSec: 'Duration (sec)',
      samplingRate: 'Audio sampling rate',
      audioChannels: 'Audio channels',
    },
    values: {
      frames: '{{count}} frames',
      frameSize: {
        fullHD: 'Full HD',
        hd: 'HD',
        uhd4k: '4K',
        vertical: 'Vertical',
        square: 'Square',
        custom: 'Custom',
      },
      audioChannels: {
        stereo: 'Stereo (2ch)',
        mono: 'Mono (1ch)',
      },
    },
    cancel: 'Cancel',
    apply: 'Apply',
    create: 'Create',
  },
  importPackModal: {
    title: 'Import project package',
    importing: 'Select importing project package (.delirpp)',
    extracting: 'Select where to extract the project',
    buttons: {
      continue: 'Open',
      cancel: 'Cancel',
    },
    errors: {
      requireImportFile: 'Require to select importing package file',
      requireExportDir: 'Require to select extract directory',
    },
  },
  renderingSettingModal: {
    title: 'Start rendering',
    cancel: 'Cancel',
    startRendering: 'Start rendering',
    encodingPreset: 'Encoding preset',
    saveTo: 'Save to',
    saveToPlaceholder: 'Click to select a file',
    advancedOptions: 'Advanced options',
    bitrate: 'Bitrate',
    format: 'File format',
    videoCodec: 'Video codec',
    useAlpha: 'Enable alpha channel (if codec supported)',
    audioCodec: 'Audio codec',
    errors: {
      destRequired: 'Require to select destination file',
    },
  },
  menu: {
    appMenu: {
      home: 'Show home',
      about: 'About Delir',
      documents: 'Documents (Japanese)',
      preference: 'Preference',
      openPluginDir: 'Open plugins directory',
      quit: 'Quit Delir',
    },
    file: {
      label: 'File',
      newProject: 'New Project',
      openProject: 'Open',
      save: 'Save',
      saveAs: 'Save as ...',
      importProjectPack: 'Import project from .delirpp',
      exportProjectPack: 'Export project as package',
      rendering: 'Rendering',
    },
    edit: {
      label: 'Edit',
      undo: 'Undo',
      redo: 'Redo',
      cut: 'Cut',
      copy: 'Copy',
      paste: 'Paste',
      selectAll: 'Select All',
    },
    preview: {
      label: 'Preview',
      play: 'Play',
      pause: 'Pause',
    },
    develop: {
      label: 'Development',
      reload: 'Reload',
      toggleDevTool: 'Toggle DevTools',
    },
    help: {
      label: 'Help',
    },
    modals: {
      unsavedChangesLost: 'Unsaved changes in the current project will be lost.',
      saveAs: {
        title: 'Save as ...',
        save: 'Save',
      },
      exportProject: {
        title: 'Save project package',
        save: 'Save',
      },
      openProject: {
        title: 'Open Project',
        confirm: 'Open another project?',
        continue: 'Open without saving',
        cancel: 'Cancel',
      },
      newProject: {
        confirm: 'Create a new project?',
        continue: 'Create without saving',
        cancel: 'Cancel',
      },
    },
  },
  assetsView: {
    compositions: {
      title: 'Compositions',
      namePlaceHolder: 'Unnamed Composition',
      contextMenu: {
        create: 'New Composition',
        rename: 'Rename',
        remove: 'Remove',
        preference: 'Preference',
      },
    },
    assets: {
      title: 'Assets',
      namePlaceHolder: 'Unnamed file',
      empty: 'Drop files here to add them',
      missing: 'The file could not be loaded',
      contextMenu: {
        rename: 'Rename',
        replace: 'Change file',
        remove: 'Remove',
        copyAssetURI: 'Copy asset URI',
      },
    },
  },
  keyframeEditor: {
    contextMenu: {
      expression: 'Edit Expression',
      copyParamName: 'Copy parameter name',
      copyReferenceName: 'Copy effect name',
      effect: 'Add effect',
      pluginUnavailable: 'No available post-effect',
      removeEffect: 'Remove effect',
    },
    pluginMissing: 'Missing plugin: {{processorId}}',
    editScriptParam: 'Edit',
    save: 'Save',
    curve: 'Curve',
    closeCurve: 'Close the curve',
    selectParam: 'Select a parameter to edit its curve',
    notAnimatable: "This parameter can't be animated",
    previousKeyframe: 'Go to the previous keyframe',
    toggleKeyframe: 'Add or remove a keyframe',
    nextKeyframe: 'Go to the next keyframe',
    easing: {
      linear: 'Linear',
      smooth: 'Smooth',
      accelerate: 'Accelerate',
      decelerate: 'Decelerate',
      overshoot: 'Overshoot',
      bounce: 'Bounce',
      hold: 'Hold',
      custom: 'Custom',
      applyToAll: 'Apply to all sections',
      needsKeyframes: 'Add two or more keyframes to choose a motion',
      selectSection: 'Click between keyframes to choose a motion',
      notInterpolated: 'The value of this parameter switches at keyframes',
    },
  },
  navigationView: {
    preview: 'Preview (Space key)',
    rendering: 'Rendering',
  },
  notifications: {
    userCodeError: 'Cause error in your script',
    effectSkipped: 'An effect failed, and is not shown',
  },
  preference: {
    sidebar: {
      app: 'Application',
      general: 'General',
      renderer: 'Renderer',
      rendererGeneral: 'General',
      devel: 'Development',
      develPlugin: 'Plugin',
    },
    general: {
      title: 'General',
      language: 'Language',
    },
    rendererGeneral: {
      title: 'Rendering / General',
      ignoreMissingEffect: 'Ignore missing effect',
      ignoreMissingEffectDesc: 'Please remove the check if you want to be warned about omission of effect installation',
    },
    close: 'Close (Esc)',
  },
  pluginPreference: {
    title: 'Development / Plugins',
    watchesTitle: 'Update watching plugin directories',
    remove: 'Unwatch',
    add: 'Add',
    noEntry: 'No any plugin watches',
  },
  volumeControl: {
    volume: 'Preview volume',
    mute: 'Mute',
    unmute: 'Unmute',
  },
  renderingWaiter: {
    step: {
      started: 'Rendering started',
      rendering: 'Rendering... {{progression}}%',
      encoding: 'Encoding...',
      completed: 'Rendering completed',
    },
    close: 'Close',
  },
  timeline: {
    placeHolder: {
      layerName: 'Unnamed Layer',
    },
    layers: 'Layers',
    snapping: 'Snapping',
    curve: 'Curve',
    errors: {
      compositionNotSelected: 'Must be select any composition before add assets to timeline',
    },
  },
  gradations: {
    contextMenu: {
      seekToHead: 'Seek to start',
    },
  },
  layer: {
    contextMenu: {
      createClip: 'Create clip',
      addLayerHere: 'Add layer here',
    },
    renderers: {
      audio: 'Audio',
      video: 'Video',
      image: 'Image',
      text: 'Text',
      adjustment: 'Adjustment clip',
      p5js: 'p5.js script',
      solid: 'Solid',
    },
  },
  layerLabel: {
    contextMenu: {
      addLayerHere: 'Add layer here',
      removeLayer: 'Remove layer',
      renameLayer: 'Rename layer (Enter)',
    },
  },
  clip: {
    contextMenu: {
      seekToHeadOfClip: 'Seek to clip head',
      seekToTailOfClip: 'Seek to clip tail',
      effect: 'Effect',
      remove: 'Remove',
      pluginUnavailable: 'No available post-effect',
    },
  },
  home: {
    create: 'Create',
    open: 'Open',
    close: 'Close',
  },
}
