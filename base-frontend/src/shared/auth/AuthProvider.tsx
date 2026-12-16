import { useMemo, useState, type ReactNode } from 'react'
import { env } from '@/shared/config/env'
import { AuthContext, type AuthContextValue } from './authContext'
import { createMockUser, MOCK_AUTH_STORAGE_KEY, readStoredUser } from './mockUser'
import type { AuthUser } from './roles'

/**
 * Mock auth for development and testing only: lets you switch roles and keeps the
 * choice for the browser session. It is NOT security; the backend must always
 * check permissions. Replace the body with real auth, keeping AuthContextValue.
 * Disabled (fail closed: nobody is signed in) unless VITE_ENABLE_MOCK_AUTH=true.
 */
export function AuthProvider({
  children,
  mockAuthEnabled = env.enableMockAuth,
}: {
  children: ReactNode
  mockAuthEnabled?: boolean
}) {
  const [user, setUser] = useState<AuthUser | null>(() =>
    mockAuthEnabled ? readStoredUser(sessionStorage) : null,
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      mockAuthEnabled,
      signInAs(role) {
        if (!mockAuthEnabled) return
        const next = createMockUser(role)
        sessionStorage.setItem(MOCK_AUTH_STORAGE_KEY, JSON.stringify(next))
        setUser(next)
      },
      signOut() {
        sessionStorage.removeItem(MOCK_AUTH_STORAGE_KEY)
        setUser(null)
      },
    }),
    [user, mockAuthEnabled],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
