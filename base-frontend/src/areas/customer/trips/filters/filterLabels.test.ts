import { describe, expect, it } from 'vitest'
import { priceLabel } from './filterLabels'

const plain = (text: string) => text.replace(/\u00a0/g, ' ')

describe('priceLabel', () => {
  it.each([
    [null, null, 'Giá'],
    [200000, null, 'Từ 200.000 ₫'],
    [null, 300000, 'Đến 300.000 ₫'],
    [200000, 300000, '200.000 – 300.000 ₫'],
    [0, 300000, '0 – 300.000 ₫'],
  ])('từ %s đến %s ghi "%s"', (min, max, label) => {
    expect(plain(priceLabel(min, max))).toBe(label)
  })
})
