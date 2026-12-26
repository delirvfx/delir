export const neverCheck = (value: never): never => {
  throw new Error(`Unexpected value given ${value}`)
}
