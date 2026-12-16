// Mock authentication: for development and testing only. Not a security mechanism.
import { isRole, roleLabel, type AuthUser, type Role } from './roles'

export const MOCK_AUTH_STORAGE_KEY = 'tp.mockAuth'

export function createMockUser(role: Role): AuthUser {
  return { id: `mock-${role}`, displayName: `${roleLabel[role]} (demo)`, role }
}

/** Corrupted or unknown data means "signed out", never a crash. */
export function readStoredUser(storage: Storage): AuthUser | null {
  const raw = storage.getItem(MOCK_AUTH_STORAGE_KEY)
  if (!raw) return null

  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null

    const { id, displayName, role } = value as Record<string, unknown>
    if (typeof id !== 'string' || typeof displayName !== 'string' || !isRole(role)) return null

    return { id, displayName, role }
  } catch {
    return null
  }
}
