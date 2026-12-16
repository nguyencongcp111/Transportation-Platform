import { expect, it } from 'vitest'
import { getStartupError } from './startup'

it('thiếu VITE_API_BASE_URL trả thông báo rõ ràng', () => {
  expect(getStartupError({})).toMatch(/VITE_API_BASE_URL/)
})

it('cấu hình hợp lệ trả null', () => {
  expect(getStartupError({ VITE_API_BASE_URL: '/api' })).toBeNull()
})
