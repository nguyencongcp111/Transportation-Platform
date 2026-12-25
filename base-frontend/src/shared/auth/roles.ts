export type Role = 'customer' | 'provider' | 'driver' | 'admin' | 'supporter'

export const ROLES: readonly Role[] = ['customer', 'provider', 'driver', 'admin', 'supporter']

export const roleLabel: Record<Role, string> = {
  customer: 'Khách hàng',
  provider: 'Nhà cung cấp',
  driver: 'Tài xế',
  admin: 'Quản trị viên',
  supporter: 'Nhân viên hỗ trợ',
}

export const roleHomePath: Record<Role, string> = {
  customer: '/',
  provider: '/provider',
  driver: '/driver',
  admin: '/admin',
  supporter: '/support',
}

/** Where a user lands after signing in or opening an area their roles do not allow. */
const ROLE_PRIORITY: readonly Role[] = ['admin', 'supporter', 'provider', 'driver', 'customer']

export type AuthUser = {
  id: string
  email: string
  fullName: string
  phone: string | null
  roles: Role[]
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value)
}

export function primaryRole(roles: readonly Role[]): Role {
  return ROLE_PRIORITY.find((role) => roles.includes(role)) ?? 'customer'
}

export function hasAnyRole(user: AuthUser | null, allow: readonly Role[]): boolean {
  return !!user && user.roles.some((role) => allow.includes(role))
}
