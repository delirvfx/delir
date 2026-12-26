export interface ThumbnailTile {
  /** Position from the beginning of the clip */
  left: number
  /** Number of the interval on the media that the thumbnail is taken from */
  index: number
}

/** Interval in seconds between thumbnails. Powers of 2 let them be reused after the scale is changed. */
export const calcThumbnailInterval = (secondsPerTile: number) => 2 ** Math.floor(Math.log2(secondsPerTile))

/** List the tiles that overlap the range of the clip */
export const listThumbnailTiles = ({
  range,
  tileWidth,
  interval,
  toMediaTime,
}: {
  range: { left: number; right: number }
  tileWidth: number
  interval: number
  toMediaTime: (left: number) => number
}): ThumbnailTile[] => {
  const tiles: ThumbnailTile[] = []
  for (let left = Math.floor(range.left / tileWidth) * tileWidth; left < range.right; left += tileWidth) {
    tiles.push({ left, index: Math.floor(toMediaTime(left) / interval) })
  }
  return tiles
}
