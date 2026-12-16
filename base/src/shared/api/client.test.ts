import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiFetch, setAccessTokenGetter } from './client'

const fetchMock = vi.fn()
beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
  setAccessTokenGetter(() => null)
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
