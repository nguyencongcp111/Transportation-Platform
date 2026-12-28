import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { authResponse, callsTo, fakeUser, problem, stubAuthServer } from '@/test/authServer'
import { apiFetch } from '@/shared/api/client'
import { AuthProvider } from './AuthProvider'
import { getAccessToken } from './tokenStore'
import { useAuth } from './useAuth'

/** AuthProvider lives inside the app's QueryClientProvider (it clears the cache between users). */
function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

it('khôi phục phiên khi tải trang', async () => {
  stubAuthServer({ user: fakeUser(['customer', 'provider']) })
  const { result } = renderHook(() => useAuth(), { wrapper: Providers })
  expect(result.current.status).toBe('loading')
  await waitFor(() => expect(result.current.status).toBe('authenticated'))
  expect(result.current.user?.fullName).toBe('Nguyễn Văn An')
  expect(result.current.user?.roles).toEqual(['customer', 'provider'])
})

it('refresh thất bại → chưa đăng nhập', async () => {
  stubAuthServer({ user: null })
  const { result } = renderHook(() => useAuth(), { wrapper: Providers })
  await waitFor(() => expect(result.current.status).toBe('anonymous'))
  expect(result.current.user).toBeNull()
})

it('đăng nhập lưu token trong bộ nhớ', async () => {
  stubAuthServer({
    user: null,
    extra: (url) =>
      url.endsWith('/auth/login')
        ? new Response(
            JSON.stringify({
              accessToken: 'access-9',
              tokenType: 'Bearer',
              expiresIn: 900,
              user: fakeUser(),
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          )
        : undefined,
  })
  const { result } = renderHook(() => useAuth(), { wrapper: Providers })
  await waitFor(() => expect(result.current.status).toBe('anonymous'))
  await act(() => result.current.login('an@mail.com', 'Secret123'))
  expect(result.current.status).toBe('authenticated')
  expect(getAccessToken()).toBe('access-9')
  expect(sessionStorage.length).toBe(0)
  expect(localStorage.getItem('access-9')).toBeNull()
})

it.each([
  [503, 'authenticated'],
  [401, 'anonymous'],
])('đang dùng mà làm mới phiên trả %i → %s', async (refreshStatus, expected) => {
  let signedIn = true
  stubAuthServer({
    user: fakeUser(),
    extra: (url) => {
      if (url.endsWith('/private')) return problem(401, 'UNAUTHORIZED')
      if (url.endsWith('/auth/refresh') && !signedIn) return problem(refreshStatus, 'X')
      return undefined
    },
  })
  const { result } = renderHook(() => useAuth(), { wrapper: Providers })
  await waitFor(() => expect(result.current.status).toBe('authenticated'))
  signedIn = false
  await act(() => expect(apiFetch('/private')).rejects.toMatchObject({ status: 401 }))
  expect(result.current.status).toBe(expected)
})

it('đăng xuất xoá phiên cục bộ kể cả khi mạng lỗi', async () => {
  const fetchMock = stubAuthServer({
    user: fakeUser(),
    extra: (url) =>
      url.endsWith('/auth/logout') ? Promise.reject(new TypeError('offline')) : undefined,
  })
  const { result } = renderHook(() => useAuth(), { wrapper: Providers })
  await waitFor(() => expect(result.current.status).toBe('authenticated'))
  await act(() => result.current.logout())
  expect(result.current.status).toBe('anonymous')
  expect(getAccessToken()).toBeNull()
  expect(callsTo(fetchMock, '/auth/logout')).toHaveLength(1)
})

it('xoá dữ liệu đã tải khi đăng xuất hoặc đổi người dùng', async () => {
  const next = authResponse(fakeUser(['customer'], { id: 'b' }))
  stubAuthServer({
    user: fakeUser(['customer'], { id: 'a' }),
    extra: (url) =>
      url.endsWith('/auth/login')
        ? new Response(JSON.stringify(next), { headers: { 'Content-Type': 'application/json' } })
        : undefined,
  })
  const client = new QueryClient()
  const { result } = renderHook(() => useAuth(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <AuthProvider>{children}</AuthProvider>
      </QueryClientProvider>
    ),
  })
  await waitFor(() => expect(result.current.user?.id).toBe('a'))

  client.setQueryData(['private'], 'của a')
  await act(() => result.current.login('b@mail.com', 'Secret123'))
  expect(client.getQueryData(['private'])).toBeUndefined()

  client.setQueryData(['private'], 'của b')
  await act(() => result.current.logout())
  expect(client.getQueryData(['private'])).toBeUndefined()
})

it('vai trò lạ từ server bị bỏ qua', async () => {
  stubAuthServer({
    user: null,
    extra: (url) =>
      url.endsWith('/auth/refresh')
        ? new Response(
            JSON.stringify({
              accessToken: 'a',
              tokenType: 'Bearer',
              expiresIn: 900,
              user: { ...fakeUser(), roles: ['customer', 'hacker'] },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          )
        : undefined,
  })
  const { result } = renderHook(() => useAuth(), { wrapper: Providers })
  await waitFor(() => expect(result.current.status).toBe('authenticated'))
  expect(result.current.user?.roles).toEqual(['customer'])
  expect(problem(401, 'X').status).toBe(401)
})

it('useAuth ngoài provider báo lỗi', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(() => renderHook(() => useAuth())).toThrow('useAuth phải nằm trong AuthProvider')
})
