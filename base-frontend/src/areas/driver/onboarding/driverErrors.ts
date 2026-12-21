import { ApiError, getErrorMessage } from '@/shared/api/ApiError'

const MESSAGES: Record<string, string> = {
  PLATE_ALREADY_REGISTERED: 'Biển số này đã được đăng ký.',
  DRIVER_PROFILE_LOCKED: 'Hồ sơ đã được duyệt, không sửa được.',
  DRIVER_NOT_APPROVED: 'Hồ sơ chưa được duyệt.',
  VEHICLE_TYPE_NOT_FOUND: 'Loại xe không hợp lệ.',
}

/** Vietnamese message for driver onboarding errors, by stable error code. */
export function driverErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && MESSAGES[error.code]) return MESSAGES[error.code]
  return getErrorMessage(error)
}

export const PHONE_PATTERN = /^0\d{9,10}$/
const PLATE_PATTERN = /^[0-9]{2}[A-Z]{1,2}[0-9]{4,6}$/

/** Mirrors ride-service: upper case without spaces, dots and dashes (plan R3). */
export function isValidPlate(value: string): boolean {
  return PLATE_PATTERN.test(
    value
      .trim()
      .toUpperCase()
      .replace(/[\s.-]/g, ''),
  )
}
