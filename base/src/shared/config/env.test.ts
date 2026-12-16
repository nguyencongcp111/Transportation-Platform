import { describe, expect, it } from 'vitest'
import { readEnv } from './env'

describe('readEnv', () => {
  it('đọc VITE_API_BASE_URL', () => {
    expect(readEnv({ VITE_API_BASE_URL: '/api' })).toEqual({
      apiBaseUrl: '/api',
      enableMockAuth: false,
    })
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

  it('chỉ bật mock auth khi VITE_ENABLE_MOCK_AUTH là "true"', () => {
    const base = { VITE_API_BASE_URL: '/api' }
    expect(readEnv({ ...base, VITE_ENABLE_MOCK_AUTH: 'true' }).enableMockAuth).toBe(true)
    expect(readEnv({ ...base, VITE_ENABLE_MOCK_AUTH: 'false' }).enableMockAuth).toBe(false)
    expect(readEnv({ ...base, VITE_ENABLE_MOCK_AUTH: '1' }).enableMockAuth).toBe(false)
    expect(readEnv(base).enableMockAuth).toBe(false)
  })
})
