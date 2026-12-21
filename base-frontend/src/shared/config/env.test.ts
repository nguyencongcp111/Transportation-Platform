import { describe, expect, it } from 'vitest'
import { readEnv } from './env'

describe('readEnv', () => {
  it('đọc VITE_API_BASE_URL', () => {
    expect(readEnv({ VITE_API_BASE_URL: '/api' })).toEqual({ apiBaseUrl: '/api' })
  })

  it('bỏ dấu / ở cuối', () => {
    expect(readEnv({ VITE_API_BASE_URL: 'https://api.example.com/v1/' }).apiBaseUrl).toBe(
      'https://api.example.com/v1',
    )
  })

  it('báo lỗi khi thiếu hoặc rỗng', () => {
    expect(() => readEnv({})).toThrow(/VITE_API_BASE_URL/)
    expect(() => readEnv({ VITE_API_BASE_URL: '   ' })).toThrow(/VITE_API_BASE_URL/)
  })
})
