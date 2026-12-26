/**
 * Provides `document.createElement('canvas')` in a worker,
 * so that effects written for the main thread work if they need only canvases.
 */
Object.assign(globalThis, {
  document: {
    createElement: (tagName: string) => {
      if (tagName.toLowerCase() !== 'canvas') {
        throw new Error(`<${tagName}> can't be created by effects that run in workers`)
      }
      // The default size of the element
      return new OffscreenCanvas(300, 150)
    },
  },
})
