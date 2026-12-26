import { SurfacePool } from './SurfacePool'
import type { SurfaceReference } from './surface'

const createReference = (id: number): SurfaceReference => ({ type: 'ioSurface', id })

describe('SurfacePool', () => {
  const setup = () => {
    const closed: string[] = []
    const openSurface = vi.fn((reference: SurfaceReference, pid: number) => ({
      handle: {},
      close: () => closed.push(JSON.stringify([pid, reference])),
    }))
    return { pool: new SurfacePool(openSurface), openSurface, closed }
  }

  it('opens a surface once while it is the same', async () => {
    const { pool, openSurface, closed } = setup()
    const slot = await pool.borrow()
    const handle = pool.getHandle(slot, createReference(1), 100)

    expect(pool.getHandle(slot, createReference(1), 100)).toBe(handle)
    expect(openSurface).toHaveBeenCalledTimes(1)
    expect(closed).toEqual([])
  })

  it('closes the previous one when the surface or the process is replaced', async () => {
    const { pool, closed } = setup()
    const slot = await pool.borrow()
    pool.getHandle(slot, createReference(1), 100)
    pool.getHandle(slot, createReference(2), 100)
    pool.getHandle(slot, createReference(2), 200)

    expect(closed).toEqual([JSON.stringify([100, createReference(1)]), JSON.stringify([100, createReference(2)])])
  })

  it('waits for a slot when all of them are lent', async () => {
    const { pool } = setup()
    const slots = await Promise.all(Array.from({ length: 8 }, () => pool.borrow()))
    const onBorrow = vi.fn()
    const borrowing = pool.borrow().then(onBorrow)
    await Promise.resolve()
    expect(onBorrow).not.toHaveBeenCalled()

    pool.giveBack(slots[3])
    await borrowing
    expect(onBorrow).toHaveBeenCalledWith(slots[3])
  })
})
