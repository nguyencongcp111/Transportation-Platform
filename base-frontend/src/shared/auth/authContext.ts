import { createContext } from 'react'
import type { AuthUser, Role } from './roles'

export type AuthContextValue = {
  user: AuthUser | null
  /** False in production builds: there is no real sign-in yet. */
  mockAuthEnabled: boolean
  signInAs(role: Role): void
  signOut(): void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
