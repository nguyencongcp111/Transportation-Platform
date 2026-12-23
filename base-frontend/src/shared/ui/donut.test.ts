import { expect, it } from 'vitest'
import { donutShares } from './donut'

const percents = (values: number[]) => donutShares(values).map((s) => s.percent)

it('tính phần trăm một chữ số thập phân theo kiểu Việt Nam', () => {
  expect(percents([56, 6, 8])).toEqual(['80%', '8,6%', '11,4%'])
})

it('chưa có gì thì mọi phần là 0%', () => {
  expect(percents([0, 0, 0])).toEqual(['0%', '0%', '0%'])
  expect(donutShares([0, 0, 0]).every((s) => s.fraction === 0)).toBe(true)
})

it('một phần chiếm hết', () => {
  expect(donutShares([5, 0, 0])[0]).toEqual({ fraction: 1, percent: '100%' })
})
