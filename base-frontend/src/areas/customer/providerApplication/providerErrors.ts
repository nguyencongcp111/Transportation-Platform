import { ApiError, getErrorMessage } from '@/shared/api/ApiError'

const MESSAGES: Record<string, string> = {
  TAX_CODE_ALREADY_REGISTERED: 'Mã số thuế này đã được đăng ký.',
  PROVIDER_APPLICATION_LOCKED: 'Hồ sơ đã được duyệt, không sửa được.',
  ALREADY_PROVIDER_STAFF: 'Tài khoản đã thuộc một nhà xe.',
}

/** Vietnamese message for provider application errors, by stable error code. */
export function providerErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && MESSAGES[error.code]) return MESSAGES[error.code]
  return getErrorMessage(error)
}

/** Mirrors transport-service (plan P2). */
export const TAX_CODE_PATTERN = /^\d{10}(-\d{3})?$/
export const PHONE_PATTERN = /^0\d{9,10}$/
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+$/
