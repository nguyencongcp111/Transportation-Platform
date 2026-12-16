import { expect, it } from 'vitest'
import { createMockUser, MOCK_AUTH_STORAGE_KEY, readStoredUser } from './mockUser'

it('đọc user hợp lệ', () => {
  sessionStorage.setItem(MOCK_AUTH_STORAGE_KEY, JSON.stringify(createMockUser('admin')))
  expect(readStoredUser(sessionStorage)).toEqual({
    id: 'mock-admin',
    displayName: 'Quản trị viên (demo)',
    role: 'admin',
  })
})

it('không có dữ liệu thành null', () => {
  expect(readStoredUser(sessionStorage)).toBeNull()
})

it.each(['not-json', '{"id":"1","displayName":"x","role":"hacker"}', '{"role":"admin"}', 'null'])(
  'dữ liệu hỏng %s thành null',
  (raw) => {
    sessionStorage.setItem(MOCK_AUTH_STORAGE_KEY, raw)
    expect(readStoredUser(sessionStorage)).toBeNull()
  },
)
