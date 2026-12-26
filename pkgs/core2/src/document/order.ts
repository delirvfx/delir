const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

/**
 * Create a key that sorts between two keys, as a fraction written in base 62.
 * `null` means the beginning or the end of the list.
 */
export const createOrderBetween = (before: string | null, after: string | null): string => {
  if (before !== null && after !== null && before >= after) {
    throw new Error(`Order keys are reversed (${before} >= ${after})`)
  }
  return findMidpoint(before ?? '', after)
}

/** Create keys for a new list */
export const createOrderSequence = (count: number): string[] => {
  const width = Math.max(1, Math.ceil(Math.log(count + 1) / Math.log(DIGITS.length)))
  // The last digit is never 0, because no key fits between `a` and `a0`
  return Array.from({ length: count }, (_, index) => `${toDigits(index, width)}V`)
}

export const compareOrder = (a: { id: string; order: string }, b: { id: string; order: string }): number =>
  compareStrings(a.order, b.order) || compareStrings(a.id, b.id)

const compareStrings = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

const findMidpoint = (before: string, after: string | null): string => {
  if (after !== null) {
    // Keep the common prefix, treating missing digits of `before` as 0
    let length = 0
    while ((before[length] ?? DIGITS[0]) === after[length]) length++
    if (length > 0) return after.slice(0, length) + findMidpoint(before.slice(length), after.slice(length))
  }

  const beforeDigit = before ? DIGITS.indexOf(before[0]) : 0
  const afterDigit = after !== null ? DIGITS.indexOf(after[0]) : DIGITS.length
  if (afterDigit - beforeDigit > 1) return DIGITS[Math.round((beforeDigit + afterDigit) / 2)]
  if (after !== null && after.length > 1) return after[0]
  return DIGITS[beforeDigit] + findMidpoint(before.slice(1), null)
}

const toDigits = (value: number, width: number) => {
  let digits = ''
  for (let rest = value; digits.length < width; rest = Math.floor(rest / DIGITS.length)) {
    digits = DIGITS[rest % DIGITS.length] + digits
  }
  return digits
}
