import { findDroppedProject, getDroppedMedia } from './droppedFiles'

const createDataTransfer = (...names: string[]) => {
  const items = names.map((name) => ({
    webkitGetAsEntry: () => ({ isFile: !name.endsWith('/') }),
    getAsFile: () => new File([], name),
  }))
  return { items } as unknown as DataTransfer
}

describe('droppedFiles', () => {
  it.each(['a.delir', 'a.delirpp', 'A.DELIR'])('Should regard %s as a project', (name) => {
    expect(findDroppedProject(createDataTransfer('b.mp4', name))?.getAsFile()?.name).toBe(name)
    expect(getDroppedMedia(createDataTransfer('b.mp4', name)).map(({ name }) => name)).toEqual(['b.mp4'])
  })

  it('Should not find a project among media', () => {
    expect(findDroppedProject(createDataTransfer('a.mp4', 'delir.png'))).toBeNull()
  })

  it('Should leave directories out', () => {
    expect(getDroppedMedia(createDataTransfer('movies/', 'a.mp4')).map(({ name }) => name)).toEqual(['a.mp4'])
  })
})
