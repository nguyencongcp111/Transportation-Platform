import { createContext } from 'react'
import type { AuthUser } from './roles'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export type AuthContextValue = {
  /** "loading" while the session is being restored from the refresh cookie. */
  status: AuthStatus
  user: AuthUser | null
  login(email: string, password: string): Promise<AuthUser>
  register(input: { email: string; password: string; fullName: string }): Promise<AuthUser>
  logout(): Promise<void>
  /** Starts a session from an auth response obtained elsewhere (e.g. after a password change). */
  applySession(response: { accessToken: string; user: AuthUser }): void
  setUser(user: AuthUser): void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
