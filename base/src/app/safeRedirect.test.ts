import { expect, it } from 'vitest'
import { safeRedirect } from './safeRedirect'

it.each([
  ['/account', '/account'],
  ['/provider?tab=1', '/provider?tab=1'],
  ['//evil.com', '/'],
  ['/\\evil.com', '/'],
  ['https://evil.com', '/'],
  ['account', '/'],
  [null, '/'],
])('safeRedirect(%s) → %s', (input, expected) => {
  expect(safeRedirect(input, '/')).toBe(expected)
})
