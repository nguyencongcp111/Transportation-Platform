import { expect, it } from 'vitest'
import { shortStopName } from './stopName'

it.each([
  ['Bến xe Cầu Rào', 'Cầu Rào'],
  ['Văn phòng 12 Lạch Tray', 'Văn phòng 12 Lạch Tray'],
  ['Bến xe', 'Bến xe'],
])('%s rút gọn thành %s', (name, short) => {
  expect(shortStopName(name)).toBe(short)
})
