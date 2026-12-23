import type { Role } from '@/shared/auth'

export type UserStatus = 'ACTIVE' | 'LOCKED'

export type AdminUser = {
  id: string
  email: string
  fullName: string
  phone: string | null
  roles: Role[]
  status: UserStatus
  createdAt: string
}

export type UserFilter = { query: string; role: string; status: string }

/** Internal roles; provider and driver come only from their approval flows. */
export type AssignableRole = 'admin' | 'supporter'
export const ASSIGNABLE_ROLES: readonly AssignableRole[] = ['admin', 'supporter']

export type UserAuditEntry = {
  id: string
  action: 'LOCK' | 'UNLOCK' | 'GRANT_ROLE' | 'REVOKE_ROLE'
  role: Role | null
  reason: string | null
  actorId: string
  actorEmail: string
  occurredAt: string
}

export const USER_STATUS: Record<UserStatus, { label: string; color: string }> = {
  ACTIVE: { label: 'Đang hoạt động', color: 'green' },
  LOCKED: { label: 'Đã khoá', color: 'red' },
}
