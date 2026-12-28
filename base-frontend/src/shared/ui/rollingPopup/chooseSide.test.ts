import { expect, it } from 'vitest'
import { chooseSide } from './chooseSide'

it('đủ chỗ bên dưới thì mở xuống', () => {
  expect(chooseSide({ above: 50, below: 400 }, 300)).toBe('below')
})

it('vừa khít bên dưới vẫn mở xuống', () => {
  expect(chooseSide({ above: 500, below: 308 }, 300)).toBe('below')
})

it('thiếu chỗ dưới, trên rộng hơn thì mở lên', () => {
  expect(chooseSide({ above: 600, below: 120 }, 300)).toBe('above')
})

it('cả hai thiếu thì chọn bên rộng hơn', () => {
  expect(chooseSide({ above: 100, below: 200 }, 300)).toBe('below')
})
