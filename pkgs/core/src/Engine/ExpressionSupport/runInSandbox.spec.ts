import { runInSandbox } from './runInSandbox'

describe('runInSandbox', () => {
  it('Should return the completion value', () => {
    expect(runInSandbox('const a = value * 2; a + 1', { value: 10 })).toBe(21)
    expect(runInSandbox(';({ a: Math.max(1, 2) })', {})).toEqual({ a: 2 })
  })

  it('Should hide globals of the environment', () => {
    expect(
      runInSandbox('[typeof window, typeof document, typeof fetch, typeof process, typeof globalThis]', {}),
    ).toEqual(Array(5).fill('undefined'))
    expect(runInSandbox('this === window || this.document', {})).toBe(undefined)
  })

  it('Should throw on accessing undefined variables', () => {
    expect(() => runInSandbox('notDefined', {})).toThrow(ReferenceError)
  })

  it('Should prefer declared functions over hidden globals and the scope', () => {
    const code = 'function stop() { return 1 }; function circle() { return 2 }; [stop(), circle()]'
    expect(runInSandbox(code, { circle: () => 0 })).toEqual([1, 2])
  })

  it('Should keep assigned variables in the sandbox', () => {
    const scope = { width: 1 }
    const { set, get } = runInSandbox(
      'function set() { width = 2; count = 3 }; function get() { return [width, count] }; ({ set, get })',
      scope,
    )
    set()
    expect(get()).toEqual([2, 3])
    expect(scope).toEqual({ width: 1 })
    expect(globalThis).not.toHaveProperty('count')
  })

  it('Should throw on syntax error', () => {
    expect(() => runInSandbox('const a', {})).toThrow(SyntaxError)
  })
})
