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

  // Clearing also cancels running requests, and a page waiting for one would load forever. So the
  // cache is kept when nobody was signed in: it then holds public data only.
  const changeCacheOwner = useCallback(
    (userId: string | null) => {
      if (cacheOwner.current !== null && cacheOwner.current !== userId) queryClient.clear()
      cacheOwner.current = userId
    },
    [queryClient],
  )

  const applySession = useCallback(
    (response: { accessToken: string; user: AuthUser }) => {
      changeCacheOwner(response.user.id)
      setAccessToken(response.accessToken)
      setUserState(response.user)
      setStatus('authenticated')
    },
    [changeCacheOwner],
  )

  const clearSession = useCallback(() => {
    changeCacheOwner(null)
    setAccessToken(null)
    setUserState(null)
    setStatus('anonymous')
  }, [changeCacheOwner])

  useEffect(() => {
    setAccessTokenGetter(getAccessToken)
    setUnauthorizedHandler(async () => {
      try {
        const response = await refreshSession()
        if (response) {
          applySession(response)
          return true
        }
        clearSession()
      } catch {
        // Identity did not answer, which says nothing about the session: stay signed in and let the
        // request fail. The next one tries again.
      }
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
