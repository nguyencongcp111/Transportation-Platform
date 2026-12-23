import type { AdminUser, UserAuditEntry } from './types'

export { json, page, problemJson } from '@/areas/admin/providers/testData'

export const USER_ID = '00000000-0000-0000-0000-00000000f001'

/** The signed-in administrator of renderRoute. */
export const OWN_ID = '00000000-0000-0000-0000-000000000001'

export const adminUser = (overrides: Partial<AdminUser> = {}): AdminUser => ({
  id: USER_ID,
  email: 'binh@mail.com',
  fullName: 'Trần Bình',
  phone: '0912345678',
  roles: ['customer'],
  status: 'ACTIVE',
  createdAt: '2026-12-21T03:00:00Z',
  ...overrides,
})

export const auditEntry = (overrides: Partial<UserAuditEntry> = {}): UserAuditEntry => ({
  id: 'log-1',
  action: 'LOCK',
  role: null,
  reason: 'Gian lận vé',
  actorId: OWN_ID,
  actorEmail: 'an@mail.com',
  occurredAt: '2026-12-22T03:00:00Z',
  ...overrides,
})
