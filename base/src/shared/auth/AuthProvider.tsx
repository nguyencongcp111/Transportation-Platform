import { useMemo, useState, type ReactNode } from 'react'
import { AuthContext, type AuthContextValue } from './authContext'
import { createMockUser, MOCK_AUTH_STORAGE_KEY, readStoredUser } from './mockUser'
import type { AuthUser } from './roles'

/**
 * Mock auth for development and testing only: lets you switch roles and keeps the
 * choice for the browser session. It is NOT security; the backend must always
 * check permissions. Replace the body with real auth, keeping AuthContextValue.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readStoredUser(sessionStorage))

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      signInAs(role) {
        const next = createMockUser(role)
        sessionStorage.setItem(MOCK_AUTH_STORAGE_KEY, JSON.stringify(next))
        setUser(next)
      },
      signOut() {
        sessionStorage.removeItem(MOCK_AUTH_STORAGE_KEY)
        setUser(null)
      },
    }),
    [user],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
