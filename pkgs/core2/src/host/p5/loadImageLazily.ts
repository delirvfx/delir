import P5 from 'p5'

/**
 * Load an image into a `p5.Image` that is returned at once, and which can also be awaited.
 * Sketches for p5.js 1.x use the result without waiting, while the ones for 2.x await it.
 */
export const loadImageLazily = (
  p5: any,
  url: string,
  onLoad?: (image: unknown) => void,
  onError?: (error: unknown) => void,
): { image: unknown; loading: Promise<unknown> } => {
  const image = new P5.Image(1, 1, p5)

  const load = async () => {
    try {
      const { canvas, drawingContext, width, height, gifProperties } = await P5.prototype.loadImage.call(p5, url)
      Object.assign(image, { canvas, drawingContext, width, height, gifProperties })
      image.setModified(true)
    } finally {
      // Otherwise resolving a promise with the image would wait for the image again
      delete image.then
    }
    onLoad?.(image)
    return image
  }

  const loading = load()
  // biome-ignore lint/suspicious/noThenProperty: makes the image awaitable until it is loaded
  image.then = loading.then.bind(loading)

  // A failure is passed to those who wait for the image. Others go on with the empty one, as in p5.js 1.x.
  const settled = loading.catch((e) => {
    if (onError) onError(e)
    else console.error(e)
  })
  return { image, loading: settled }
}
