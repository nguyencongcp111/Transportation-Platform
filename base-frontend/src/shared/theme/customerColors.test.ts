import { expect, it } from 'vitest'
import { sourceFiles } from '@/test/sourceFiles'
import { customerColors, type CustomerColor } from './customerColors'

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

// WCAG AA: 4.5 for text, 3 for the edges of inputs and seats.
it.each<[CustomerColor, CustomerColor, number]>([
  ['text', 'white', 4.5],
  ['muted', 'white', 4.5],
  ['placeholder', 'white', 4.5],
  ['error', 'white', 4.5],
  ['white', 'brand', 4.5],
  ['brandDark', 'brandPale', 4.5],
  ['heldText', 'held', 4.5],
  ['white', 'sold', 4.5],
  ['closedText', 'white', 4.5],
  ['amber', 'amberPale', 4.5],
  ['green', 'greenPale', 4.5],
  ['bankInk', 'white', 4.5],
  ['bankInk', 'bankGround', 4.5],
  ['bankEdge', 'white', 3],
  ['control', 'white', 3],
  ['control', 'held', 3],
  ['brand', 'white', 3],
])('%s trên %s đủ tương phản (%d:1)', (front, back, least) => {
  expect(contrast(customerColors[front], customerColors[back])).toBeGreaterThanOrEqual(least)
})

it('khu khách hàng không ghi cứng mã màu', () => {
  const files = sourceFiles(['src/areas/customer', 'src/app/pages'], /\.(css|tsx)$/)
  expect(files.length).toBeGreaterThan(40)
  const fixed = files.filter(({ text }) => /#[0-9a-f]{3,8}\b|rgba\(/i.test(text))
  expect(fixed.map(({ path }) => path)).toEqual([])
})
