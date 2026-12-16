import { ApiError, getErrorMessage } from '@/shared/api/ApiError'

const MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng.',
  ACCOUNT_LOCKED: 'Tài khoản đã bị khoá. Vui lòng liên hệ hỗ trợ.',
  EMAIL_ALREADY_EXISTS: 'Email này đã được sử dụng.',
  PHONE_ALREADY_EXISTS: 'Số điện thoại này đã được sử dụng.',
  INVALID_CURRENT_PASSWORD: 'Mật khẩu hiện tại không đúng.',
}

/** Vietnamese message for authentication and profile errors, by stable error code. */
export function authErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && MESSAGES[error.code]) return MESSAGES[error.code]
  return getErrorMessage(error)
}

export function hasErrorCode(error: unknown, code: string): boolean {
  return error instanceof ApiError && error.code === code
}

/**
 * Field names reported in a 422 response. Server messages are English validation texts, so
 * callers show their own Vietnamese message for each field instead.
 */
export function invalidFields(error: unknown): string[] {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_ERROR') return []
  const errors = (error.body as { errors?: { field?: unknown }[] } | undefined)?.errors ?? []
  return errors.map((e) => e.field).filter((f): f is string => typeof f === 'string')
}
