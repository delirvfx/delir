import { transform } from 'sucrase'

/** Strip type annotations from TypeScript code */
export const compileTypeScript = (code: string) =>
  transform(code, { transforms: ['typescript'], disableESTransforms: true }).code
