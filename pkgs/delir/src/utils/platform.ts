export const Platform = {
  get cmdOrCtrl() {
    return this.isMacOS ? 'Cmd' : 'Ctrl'
  },

  isWindows: navigator.platform.startsWith('Win'),
  isMacOS: navigator.platform.startsWith('Mac'),
  isLinux: navigator.platform.startsWith('Linux'),
}
