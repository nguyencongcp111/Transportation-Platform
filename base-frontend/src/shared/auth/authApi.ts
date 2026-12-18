import { apiFetch } from '@/shared/api/client'
import { isRole, type AuthUser } from './roles'

export type AuthResponse = {
  accessToken: string
  tokenType: 'Bearer'
  expiresIn: number
  user: AuthUser
}

type RawUser = Omit<AuthUser, 'roles'> & { roles: unknown[] }
type RawAuthResponse = Omit<AuthResponse, 'user'> & { user: RawUser }

/** Unknown roles from the server are dropped instead of trusted. */
function toUser(raw: RawUser): AuthUser {
  return { ...raw, phone: raw.phone ?? null, roles: raw.roles.filter(isRole) }
}

function toAuthResponse(raw: RawAuthResponse): AuthResponse {
  return { ...raw, user: toUser(raw.user) }
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  return toAuthResponse(
    await apiFetch<RawAuthResponse>('/auth/login', { method: 'POST', body: { email, password } }),
  )
}

export async function register(input: {
  email: string
  password: string
  fullName: string
}): Promise<AuthResponse> {
  return toAuthResponse(
    await apiFetch<RawAuthResponse>('/auth/register', { method: 'POST', body: input }),
  )
}

/** Uses the HttpOnly refresh cookie (sent automatically, same origin). */
export async function refresh(): Promise<AuthResponse> {
  return toAuthResponse(await apiFetch<RawAuthResponse>('/auth/refresh', { method: 'POST' }))
}

export async function logout(): Promise<void> {
  await apiFetch<void>('/auth/logout', { method: 'POST' })
}

export async function getMe(): Promise<AuthUser> {
  return toUser(await apiFetch<RawUser>('/users/me'))
}

export async function updateMe(input: {
  fullName: string
  phone: string | null
}): Promise<AuthUser> {
  return toUser(await apiFetch<RawUser>('/users/me', { method: 'PATCH', body: input }))
}

export async function changePassword(input: {
  currentPassword: string
  newPassword: string
}): Promise<AuthResponse> {
  return toAuthResponse(
    await apiFetch<RawAuthResponse>('/users/me/password', { method: 'POST', body: input }),
  )
}

/** Grants the driver role; the new session's token already carries it (ADR-003 §5.1). */
export async function registerAsDriver(): Promise<AuthResponse> {
  return toAuthResponse(
    await apiFetch<RawAuthResponse>('/users/me/driver-registration', { method: 'POST' }),
  )
}
