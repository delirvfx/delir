/** Names of ECMAScript standard globals that sandboxed code can use. `eval` is absent because it would escape the scope. */
const AVAILABLE_GLOBALS = new Set([
  'AggregateError',
  'Array',
  'ArrayBuffer',
  'BigInt',
  'BigInt64Array',
  'BigUint64Array',
  'Boolean',
  'DataView',
  'Date',
  'Error',
  'EvalError',
  'Float32Array',
  'Float64Array',
  'Function',
  'Infinity',
  'Int16Array',
  'Int32Array',
  'Int8Array',
  'Intl',
  'Iterator',
  'JSON',
  'Map',
  'Math',
  'NaN',
  'Number',
  'Object',
  'Promise',
  'Proxy',
  'RangeError',
  'ReferenceError',
  'Reflect',
  'RegExp',
  'Set',
  'String',
  'Symbol',
  'SyntaxError',
  'TypeError',
  'URIError',
  'Uint16Array',
  'Uint32Array',
  'Uint8Array',
  'Uint8ClampedArray',
  'WeakMap',
  'WeakRef',
  'WeakSet',
  'decodeURI',
  'decodeURIComponent',
  'encodeURI',
  'encodeURIComponent',
  'isFinite',
  'isNaN',
  'parseFloat',
  'parseInt',
  'undefined',
])

// `eval` runs in a function placed inside of `with`, so that functions and variables declared by the code
// take precedence over the names in the scope.
const createEvaluator = new Function('with (arguments[0]) { return function () { return eval(arguments[0]) } }') as (
  scope: object,
) => (code: string) => unknown

/**
 * Run sloppy mode JavaScript synchronously and return its completion value.
 *
 * Only the names in `scope` and ECMAScript standard globals are visible to the code,
 * and assignments to undeclared variables stay in the sandbox without changing `scope`.
 * This prevents accidents, but is NOT a security boundary against malicious code.
 */
export const runInSandbox = (code: string, scope: object, { filename }: { filename?: string } = {}): any => {
  const assigned: Record<PropertyKey, unknown> = Object.create(null)

  const sandbox: object = new Proxy(assigned, {
    has: (_, key) => key !== 'eval',
    get: (_, key) => {
      if (key === Symbol.unscopables) return undefined
      if (key in assigned) return assigned[key]
      if (key in scope) return Reflect.get(scope, key)
      if (AVAILABLE_GLOBALS.has(key as string)) return Reflect.get(globalThis, key)
      if (key in globalThis) return undefined
      throw new ReferenceError(`${String(key)} is not defined`)
    },
  })

  return createEvaluator(sandbox).call(sandbox, filename ? `${code}\n//# sourceURL=${filename}` : code)
}
