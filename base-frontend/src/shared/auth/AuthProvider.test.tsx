import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthProvider'
import { createMockUser, MOCK_AUTH_STORAGE_KEY, readStoredUser } from './mockUser'
import { useAuth } from './useAuth'

it('đăng nhập, lưu phiên và đăng xuất', () => {
  const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })
  expect(result.current.user).toBeNull()
  act(() => result.current.signInAs('provider'))
  expect(result.current.user?.role).toBe('provider')
  expect(readStoredUser(sessionStorage)?.role).toBe('provider')
  act(() => result.current.signOut())
  expect(result.current.user).toBeNull()
  expect(sessionStorage.getItem(MOCK_AUTH_STORAGE_KEY)).toBeNull()
})

it('khôi phục user từ sessionStorage', () => {
  sessionStorage.setItem(MOCK_AUTH_STORAGE_KEY, JSON.stringify(createMockUser('driver')))
  const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })
  expect(result.current.user?.role).toBe('driver')
})

it('useAuth ngoài provider báo lỗi', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(() => renderHook(() => useAuth())).toThrow('useAuth phải nằm trong AuthProvider')
})

it('khi tắt mock auth: không khôi phục, không đăng nhập được', () => {
  sessionStorage.setItem(MOCK_AUTH_STORAGE_KEY, JSON.stringify(createMockUser('admin')))
  const { result } = renderHook(() => useAuth(), {
    wrapper: ({ children }) => <AuthProvider mockAuthEnabled={false}>{children}</AuthProvider>,
  })
  expect(result.current.mockAuthEnabled).toBe(false)
  expect(result.current.user).toBeNull()
  act(() => result.current.signInAs('admin'))
  expect(result.current.user).toBeNull()
})
