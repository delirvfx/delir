import type { NativeApi } from '../electron/NativeApi'

const mock = {
  app: {
    platform: 'darwin',
    isDev: true,
    versions: { app: '0.0.0', electron: '0.0.0', chrome: '0.0.0', node: '0.0.0' },
  },
  dialog: {
    showSaveDialog: async () => '/path/to/movie.mp4',
    showOpenDialog: async () => ['/path/to/selected'],
  },
  shell: {
    openExternal: async (url) => void window.open(url),
  },
} satisfies { [K in keyof NativeApi]?: Partial<NativeApi[K]> }

Object.assign(window, { native: mock })
