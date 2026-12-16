import { env } from '@/shared/config/env'
import { ApiError } from './ApiError'

export type ApiRequestOptions = Omit<RequestInit, 'body'> & { body?: unknown }

let getAccessToken: () => string | null = () => null
let onUnauthorized: () => Promise<boolean> = async () => false

/** Supplies the in-memory access token (set by AuthProvider). */
export function setAccessTokenGetter(getter: () => string | null): void {
  getAccessToken = getter
}

/**
 * Called once when a request gets 401: should try to refresh the session and return true if the
 * request may be retried. Requests to /auth/ never trigger it, so refreshing cannot loop.
 */
export function setUnauthorizedHandler(handler: () => Promise<boolean>): void {
  onUnauthorized = handler
}

/**
 * The only place API errors are normalized. It does not log or notify:
 * that is done centrally by the TanStack Query caches.
 */
export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  return send<T>(path, options, true)
}

async function send<T>(path: string, options: ApiRequestOptions, mayRetry: boolean): Promise<T> {
  const { body, headers: initHeaders, ...init } = options
  const headers = new Headers(initHeaders)
  headers.set('Accept', 'application/json')

  if (body !== undefined) headers.set('Content-Type', 'application/json')

  const token = getAccessToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      ...init,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError({ status: 0, title: 'Không thể kết nối tới máy chủ' })
  }

  if (
    response.status === 401 &&
    mayRetry &&
    !path.startsWith('/auth/') &&
    (await onUnauthorized())
  ) {
    return send<T>(path, options, false)
  }
  if (!response.ok) throw await toApiError(response)

  const text = await response.text()
  if (!text) return undefined as T

  // A non-JSON success usually means /api is not routed (the SPA fallback served index.html).
  const contentType = response.headers.get('Content-Type') ?? ''
  try {
    if (!contentType.includes('json')) throw new SyntaxError('Not JSON')
    return JSON.parse(text) as T
  } catch {
    throw new ApiError({ status: response.status, title: 'Phản hồi không hợp lệ từ máy chủ' })
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  const fallbackTitle = response.statusText || 'Lỗi máy chủ'
  const contentType = response.headers.get('Content-Type') ?? ''

  if (!contentType.includes('json')) {
    return new ApiError({ status: response.status, title: fallbackTitle })
  }

  try {
    const problem = (await response.json()) as Record<string, unknown>
    return new ApiError({
      status: response.status,
      title: typeof problem.title === 'string' ? problem.title : fallbackTitle,
      detail: typeof problem.detail === 'string' ? problem.detail : undefined,
      type: typeof problem.type === 'string' ? problem.type : undefined,
      code: typeof problem.code === 'string' ? problem.code : undefined,
      body: problem,
    })
  } catch {
    return new ApiError({ status: response.status, title: fallbackTitle })
  }
}
