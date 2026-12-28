import { vi } from 'vitest'
import type { AuthUser, Role } from '@/shared/auth'

export function fakeUser(
  roles: Role[] = ['customer'],
  overrides: Partial<AuthUser> = {},
): AuthUser {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    email: 'an@mail.com',
    fullName: 'Nguyễn Văn An',
    phone: null,
    roles,
    ...overrides,
  }
}

const json = (status: number, body: unknown, type = 'application/json') =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': type } })

export const problem = (status: number, code: string, extra: Record<string, unknown> = {}) =>
  json(status, { status, title: 'Error', detail: code, code, ...extra }, 'application/problem+json')

export const authResponse = (user: AuthUser, accessToken = 'access-1') => ({
  accessToken,
  tokenType: 'Bearer',
  expiresIn: 900,
  user,
})

export type FakeHandler = (
  url: string,
  init: RequestInit,
) => Response | undefined | Promise<Response | undefined>

/**
 * Fake backend for frontend tests. The refresh endpoint signs `user` in (or answers 401 when
 * `user` is null); `extra` can answer any other request. Unknown requests get a 404 problem.
 */
export function stubAuthServer(options: { user?: AuthUser | null; extra?: FakeHandler } = {}) {
  const user = options.user ?? null
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input)
    const fromExtra = options.extra ? await options.extra(url, init) : undefined
    if (fromExtra) return fromExtra
    if (url.endsWith('/auth/refresh')) {
      return user ? json(200, authResponse(user)) : problem(401, 'INVALID_REFRESH_TOKEN')
    }
    if (url.endsWith('/auth/logout')) return new Response(null, { status: 204 })
    if (url.endsWith('/users/me/driver-registration') && user) {
      const roles = user.roles.includes('driver') ? user.roles : [...user.roles, 'driver' as const]
      return json(200, authResponse({ ...user, roles }, 'access-driver'))
    }
    return problem(404, 'NOT_FOUND')
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

export const callsTo = (fetchMock: ReturnType<typeof vi.fn>, suffix: string) =>
  fetchMock.mock.calls.filter(([input]) => String(input).endsWith(suffix))
