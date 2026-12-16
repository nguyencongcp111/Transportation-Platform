import { createContext } from 'react'
import type { AuthUser, Role } from './roles'

export type AuthContextValue = {
  user: AuthUser | null
  signInAs(role: Role): void
  signOut(): void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
