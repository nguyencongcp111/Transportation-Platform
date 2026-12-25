import { expect, it } from 'vitest'
import { safeRedirect } from './safeRedirect'

it.each([
  ['/account', '/account'],
  ['/provider?tab=1', '/provider?tab=1'],
  ['//evil.com', '/'],
  ['/\\evil.com', '/'],
  ['https://evil.com', '/'],
  // Browsers drop tabs and line breaks from a URL, so these all mean "//other.example".
  ['/\t/other.example', '/'],
  ['/\n/other.example', '/'],
  ['/\r\\other.example', '/'],
  ['//', '/'],
  ['/.//other.example', '/.//other.example'],
  ['/provider/trips?from=2026-12-20#ghe', '/provider/trips?from=2026-12-20#ghe'],
  ['account', '/'],
  [null, '/'],
])('safeRedirect(%s) → %s', (input, expected) => {
  expect(safeRedirect(input, '/')).toBe(expected)
})
