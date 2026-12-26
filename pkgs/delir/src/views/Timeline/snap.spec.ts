import { snapMovement } from './snap'

describe('snapMovement', () => {
  const targets = [0, 100, 300]

  it('Should stop the nearer edge at a target', () => {
    // The clip of 20 to 60 moves by 38, so its tail comes to 98
    expect(snapMovement({ edges: [20, 60], movement: 38, targets, threshold: 5 })).toEqual({
      movement: 40,
      snappedFrame: 100,
    })
  })

  it('Should keep the movement when no target is near', () => {
    expect(snapMovement({ edges: [20, 60], movement: 25, targets, threshold: 5 })).toEqual({
      movement: 25,
      snappedFrame: null,
    })
  })
})
