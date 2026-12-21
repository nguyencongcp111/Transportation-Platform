// Mirrors identity-service: 8–72 characters and at most 72 bytes in UTF-8 (BCrypt's limit).
// A Vietnamese letter with diacritics takes 2–3 bytes, so a shorter password can still be too long.
const MAX_BYTES = 72

export function passwordError(value: string): string | null {
  if (value.length < 8) return 'Mật khẩu cần ít nhất 8 ký tự.'
  return new TextEncoder().encode(value).length > MAX_BYTES
    ? 'Mật khẩu quá dài (tối đa 72 ký tự không dấu; mỗi chữ có dấu tính 2–3 ký tự).'
    : null
}
