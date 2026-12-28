import { expect, it } from 'vitest'
import {
  formatDate,
  formatDuration,
  formatShortDuration,
  formatTime,
  formatVnd,
  todayInVietnam,
} from './format'

it('định dạng tiền VND', () => {
  expect(formatVnd(150000)).toMatch(/150\.000\s₫/)
})

it('giờ theo múi giờ Việt Nam', () => {
  expect(formatTime('2026-12-17T16:30:00Z')).toBe('23:30')
  expect(formatTime('2026-12-17T01:00:00Z')).toBe('08:00')
})

it('ngày theo múi giờ Việt Nam', () => {
  expect(formatDate('2026-12-17T17:10:00Z')).toBe('18/12/2026')
})

it('thời lượng', () => {
  expect(formatDuration(135)).toBe('2 giờ 15 phút')
  expect(formatDuration(120)).toBe('2 giờ')
  expect(formatDuration(45)).toBe('45 phút')
})

it('thời lượng viết ngắn', () => {
  expect(formatShortDuration(170)).toBe('2g50')
  expect(formatShortDuration(125)).toBe('2g05')
  expect(formatShortDuration(120)).toBe('2g')
  expect(formatShortDuration(45)).toBe('45p')
})

it('hôm nay theo giờ Việt Nam', () => {
  expect(todayInVietnam(new Date('2026-12-16T17:30:00Z'))).toBe('2026-12-17')
  expect(todayInVietnam(new Date('2026-12-16T16:30:00Z'))).toBe('2026-12-16')
})
