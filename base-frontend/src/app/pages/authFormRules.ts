// Client-side checks that mirror identity-service rules, so users get feedback before a request.
export { passwordError } from '@/shared/auth'
export { fullNameError, phoneError } from '@/shared/lib/personRules'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function emailError(value: string): string | null {
  if (!value.trim()) return 'Vui lòng nhập email.'
  return EMAIL.test(value.trim()) ? null : 'Email không hợp lệ.'
}
