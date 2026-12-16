// Client-side checks that mirror identity-service rules, so users get feedback before a request.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE = /^0\d{9,10}$/

export function emailError(value: string): string | null {
  if (!value.trim()) return 'Vui lòng nhập email.'
  return EMAIL.test(value.trim()) ? null : 'Email không hợp lệ.'
}

export function passwordError(value: string): string | null {
  if (value.length < 8) return 'Mật khẩu cần ít nhất 8 ký tự.'
  return value.length > 72 ? 'Mật khẩu tối đa 72 ký tự.' : null
}

export function fullNameError(value: string): string | null {
  if (!value.trim()) return 'Vui lòng nhập họ và tên.'
  return value.trim().length > 100 ? 'Họ và tên tối đa 100 ký tự.' : null
}

export function phoneError(value: string): string | null {
  if (!value.trim()) return null
  return PHONE.test(value.trim()) ? null : 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.'
}
