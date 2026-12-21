import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiFetch, setAccessTokenGetter, setUnauthorizedHandler } from './client'

const fetchMock = vi.fn()
beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
  setAccessTokenGetter(() => null)
  setUnauthorizedHandler(async () => false)
})

const jsonResponse = (status: number, body: unknown, type = 'application/json') =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': type } })
const lastInit = () => fetchMock.mock.calls[0][1] as RequestInit
const lastHeaders = () => new Headers(lastInit().headers)

it('ghép baseURL và trả JSON', async () => {
  fetchMock.mockResolvedValue(jsonResponse(200, { id: 1 }))
  await expect(apiFetch('/trips/1')).resolves.toEqual({ id: 1 })
  expect(fetchMock.mock.calls[0][0]).toBe('/api/trips/1')
  expect(lastHeaders().get('Accept')).toBe('application/json')
})

it('gửi body dạng JSON', async () => {
  fetchMock.mockResolvedValue(jsonResponse(201, {}))
  await apiFetch('/bookings', { method: 'POST', body: { seat: 'A1' } })
  expect(lastInit().body).toBe('{"seat":"A1"}')
  expect(lastHeaders().get('Content-Type')).toBe('application/json')
})

it('204 trả undefined', async () => {
  fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
  await expect(apiFetch('/x', { method: 'DELETE' })).resolves.toBeUndefined()
})

it('ProblemDetail thành ApiError', async () => {
  fetchMock.mockResolvedValue(
    jsonResponse(
      409,
      { type: 'about:blank', title: 'Conflict', status: 409, detail: 'Ghế đã được giữ' },
      'application/problem+json',
    ),
  )
  await expect(apiFetch('/x')).rejects.toMatchObject({
    name: 'ApiError',
    status: 409,
    title: 'Conflict',
    detail: 'Ghế đã được giữ',
  })
})

it('body lỗi là HTML vẫn ra ApiError', async () => {
  fetchMock.mockResolvedValue(
    new Response('<html>Bad Gateway</html>', {
      status: 502,
      statusText: 'Bad Gateway',
      headers: { 'Content-Type': 'text/html' },
    }),
  )
  await expect(apiFetch('/x')).rejects.toMatchObject({
    name: 'ApiError',
    status: 502,
    title: 'Bad Gateway',
  })
})

it('mất mạng thành ApiError status 0', async () => {
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
  await expect(apiFetch('/x')).rejects.toMatchObject({
    name: 'ApiError',
    status: 0,
    title: 'Không thể kết nối tới máy chủ',
  })
})

it('AbortError giữ nguyên', async () => {
  fetchMock.mockRejectedValue(new DOMException('Aborted', 'AbortError'))
  await expect(apiFetch('/x')).rejects.toMatchObject({ name: 'AbortError' })
})

it('gắn Authorization khi có token', async () => {
  setAccessTokenGetter(() => 'abc')
  fetchMock.mockResolvedValue(jsonResponse(200, {}))
  await apiFetch('/me')
  expect(lastHeaders().get('Authorization')).toBe('Bearer abc')
})

it('200 nhưng body không phải JSON (SPA fallback trả index.html) thành ApiError', async () => {
  fetchMock.mockResolvedValue(
    new Response('<!doctype html><html></html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html' },
    }),
  )
  await expect(apiFetch('/trips')).rejects.toMatchObject({
    name: 'ApiError',
    status: 200,
    title: 'Phản hồi không hợp lệ từ máy chủ',
  })
})

it('200 với JSON hỏng thành ApiError', async () => {
  fetchMock.mockResolvedValue(
    new Response('{bad', { status: 200, headers: { 'Content-Type': 'application/json' } }),
  )
  await expect(apiFetch('/trips')).rejects.toMatchObject({ name: 'ApiError', status: 200 })
})

const problem401 = () =>
  jsonResponse(
    401,
    { status: 401, title: 'Unauthorized', code: 'UNAUTHORIZED' },
    'application/problem+json',
  )

it('401 → làm mới token một lần rồi gửi lại request', async () => {
  let token = 'old'
  setAccessTokenGetter(() => token)
  setUnauthorizedHandler(async () => {
    token = 'new'
    return true
  })
  fetchMock.mockResolvedValueOnce(problem401()).mockResolvedValueOnce(jsonResponse(200, { ok: 2 }))
  await expect(apiFetch('/users/me')).resolves.toEqual({ ok: 2 })
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(
    new Headers((fetchMock.mock.calls[1][1] as RequestInit).headers).get('Authorization'),
  ).toBe('Bearer new')
})

it('không làm mới cho các endpoint /auth/', async () => {
  const handler = vi.fn(async () => true)
  setUnauthorizedHandler(handler)
  fetchMock.mockResolvedValue(problem401())
  await expect(apiFetch('/auth/login', { method: 'POST', body: {} })).rejects.toMatchObject({
    kind: 'unauthorized',
  })
  expect(handler).not.toHaveBeenCalled()
})

it('lần gửi lại vẫn 401 → ném lỗi, không lặp vô hạn', async () => {
  setUnauthorizedHandler(async () => true)
  fetchMock.mockResolvedValue(problem401())
  await expect(apiFetch('/users/me')).rejects.toMatchObject({ kind: 'unauthorized' })
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('làm mới thất bại → ném 401', async () => {
  setUnauthorizedHandler(async () => false)
  fetchMock.mockResolvedValue(problem401())
  await expect(apiFetch('/users/me')).rejects.toMatchObject({ kind: 'unauthorized' })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('đọc code từ ProblemDetail', async () => {
  fetchMock.mockResolvedValue(
    jsonResponse(
      409,
      { status: 409, title: 'Conflict', code: 'EMAIL_ALREADY_EXISTS' },
      'application/problem+json',
    ),
  )
  await expect(apiFetch('/auth/register', { method: 'POST', body: {} })).rejects.toMatchObject({
    code: 'EMAIL_ALREADY_EXISTS',
  })
})
