import type { StreamTargetChunk } from '@ragg/deream'

/** Create a file that a movie can be streamed into without keeping the whole of it in memory */
export const openMovieFile = async (path: string): Promise<WritableStream<StreamTargetChunk>> => {
  const id = await native.fileWriter.open(path)

  return new WritableStream({
    write: ({ data, position }) => native.fileWriter.write(id, data, position),
    close: () => native.fileWriter.close(id),
    abort: async () => {
      await native.fileWriter.close(id)
      await native.fs.remove(path)
    },
  })
}
