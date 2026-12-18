import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { setAccessTokenGetter, setUnauthorizedHandler } from '@/shared/api/client'
import * as authApi from './authApi'
import { AuthContext, type AuthContextValue, type AuthStatus } from './authContext'
import type { AuthUser } from './roles'
import { refreshSession } from './session'
import { getAccessToken, setAccessToken } from './tokenStore'

/**
 * Real sign-in: a short-lived access token kept in memory and an HttpOnly refresh cookie set by
 * identity-service. The UI guards built on this context are not security; every API checks
 * permissions itself.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUserState] = useState<AuthUser | null>(null)
  const queryClient = useQueryClient()
  // Cached API data belongs to the user who fetched it: never show it to the next one.
  const cacheOwner = useRef<string | null>(null)

  const applySession = useCallback(
    (response: { accessToken: string; user: AuthUser }) => {
      if (cacheOwner.current !== response.user.id) {
        queryClient.clear()
        cacheOwner.current = response.user.id
      }
      setAccessToken(response.accessToken)
      setUserState(response.user)
      setStatus('authenticated')
    },
    [queryClient],
  )

  const clearSession = useCallback(() => {
    queryClient.clear()
    cacheOwner.current = null
    setAccessToken(null)
    setUserState(null)
    setStatus('anonymous')
  }, [queryClient])

  useEffect(() => {
    setAccessTokenGetter(getAccessToken)
    setUnauthorizedHandler(async () => {
      const response = await refreshSession().catch(() => null)
      if (response) {
        applySession(response)
        return true
      }
      clearSession()
      return false
    })

    let active = true
    refreshSession()
      .catch(() => null)
      .then((response) => {
        if (!active) return
        if (response) applySession(response)
        else clearSession()
      })
    return () => {
      active = false
    }
  }, [applySession, clearSession])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      async login(email, password) {
        const response = await authApi.login(email, password)
        applySession(response)
        return response.user
      },
      async register(input) {
        const response = await authApi.register(input)
        applySession(response)
        return response.user
      },
      async logout() {
        try {
          await authApi.logout()
        } catch {
          // The local session ends anyway; the refresh token expires on its own.
        } finally {
          clearSession()
        }
      },
      applySession,
      setUser: setUserState,
    }),
    [status, user, applySession, clearSession],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
