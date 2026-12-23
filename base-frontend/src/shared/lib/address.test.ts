import { expect, it } from 'vitest'
import { placeOf } from './address'

it('nối phường/xã với tỉnh/thành, bỏ phần trống', () => {
  expect(placeOf({ ward: 'P. Hoàng Mai', province: 'Hà Nội' })).toBe('P. Hoàng Mai, Hà Nội')
  expect(placeOf({ ward: null, province: 'Hà Nội' })).toBe('Hà Nội')
  expect(placeOf({ ward: null, province: null })).toBe('')
})
