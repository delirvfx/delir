export const Platform = {
  get cmdOrCtrl() {
    return this.isMacOS ? 'Cmd' : 'Ctrl'
  },

  isWindows: native.app.platform === 'win32',
  isMacOS: native.app.platform === 'darwin',
  isLinux: native.app.platform === 'linux',
}
