import { afterEach, expect, it, vi } from 'vitest'
import { authResponse, callsTo, fakeUser, stubAuthServer } from '@/test/authServer'
import { refreshSession } from './session'
import { getAccessToken } from './tokenStore'

afterEach(() => {
  vi.unstubAllGlobals()
})

it('các lời gọi đồng thời dùng chung một request refresh', async () => {
  const fetchMock = stubAuthServer({ user: fakeUser() })
  const results = await Promise.all([refreshSession(), refreshSession(), refreshSession()])
  expect(callsTo(fetchMock, '/auth/refresh')).toHaveLength(1)
  expect(results.every((r) => r?.user.email === 'an@mail.com')).toBe(true)
  expect(getAccessToken()).toBe('access-1')
})

it('dùng Web Locks khi trình duyệt hỗ trợ', async () => {
  stubAuthServer({ user: fakeUser() })
  const request = vi.fn((_name: string, callback: () => Promise<unknown>) => callback())
  vi.stubGlobal('navigator', { ...navigator, locks: { request } })
  await refreshSession()
  expect(request).toHaveBeenCalledWith('tp-auth-refresh', expect.any(Function))
})

it('401 trả null và xoá token', async () => {
  stubAuthServer({ user: null })
  await expect(refreshSession()).resolves.toBeNull()
  expect(getAccessToken()).toBeNull()
})

it('lần gọi sau khi xong sẽ gửi request mới', async () => {
  const fetchMock = stubAuthServer({ user: fakeUser() })
  await refreshSession()
  await refreshSession()
  expect(callsTo(fetchMock, '/auth/refresh')).toHaveLength(2)
  expect(authResponse(fakeUser()).tokenType).toBe('Bearer')
})
