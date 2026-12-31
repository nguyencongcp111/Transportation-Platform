// Client-side checks that mirror the services' rules about people, so users get feedback before a request.

const PHONE = /^0\d{9,10}$/

export function fullNameError(value: string): string | null {
  if (!value.trim()) return 'Vui lòng nhập họ và tên.'
  return value.trim().length > 100 ? 'Họ và tên tối đa 100 ký tự.' : null
}

/** An empty phone number is fine here; ask for one where it is required. */
export function phoneError(value: string): string | null {
  if (!value.trim()) return null
  return PHONE.test(value.trim()) ? null : 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.'
}
