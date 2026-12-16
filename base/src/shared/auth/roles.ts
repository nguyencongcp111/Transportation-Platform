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

export type AuthUser = {
  id: string
  displayName: string
  role: Role
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value)
}
