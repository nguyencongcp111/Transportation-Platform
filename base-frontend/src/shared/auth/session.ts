import { ApiError } from '@/shared/api/ApiError'
import { refresh, type AuthResponse } from './authApi'
import { setAccessToken } from './tokenStore'

const LOCK_NAME = 'tp-auth-refresh'

let inFlight: Promise<AuthResponse | null> | null = null

/**
 * Exchanges the refresh cookie for a new access token.
 *
 * Calls in one tab share a single request. Tabs are serialized with the Web Locks API (when
 * available): refresh tokens rotate on every use and the cookie is shared by the origin, so the
 * next tab always sends the token the previous tab just received and never triggers reuse
 * detection on the server.
 */
export function refreshSession(): Promise<AuthResponse | null> {
  if (!inFlight) {
    inFlight = withLock(doRefresh).finally(() => {
      inFlight = null
    })
  }
  return inFlight
}

async function doRefresh(): Promise<AuthResponse | null> {
  try {
    const response = await refresh()
    setAccessToken(response.accessToken)
    return response
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      setAccessToken(null)
      return null
    }
    throw error
  }
}

function withLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  return locks ? locks.request(LOCK_NAME, task) : task()
}
