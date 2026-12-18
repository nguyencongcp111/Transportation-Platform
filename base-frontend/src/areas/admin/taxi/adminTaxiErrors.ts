import { ApiError, getErrorMessage } from '@/shared/api/ApiError'

const MESSAGES: Record<string, string> = {
  DRIVER_NOT_PENDING: 'Hồ sơ đã được xử lý bởi người khác.',
  DRIVER_PROFILE_CHANGED: 'Tài xế vừa sửa hồ sơ. Vui lòng xem lại trước khi duyệt.',
  DRIVER_PROFILE_NOT_FOUND: 'Không tìm thấy hồ sơ tài xế.',
  FARE_RULE_CONFLICT: 'Bảng giá vừa được người khác thay đổi, vui lòng tải lại.',
  VEHICLE_TYPE_NOT_FOUND: 'Không tìm thấy loại xe.',
}

/** Vietnamese message for driver review and fare errors, by stable error code. */
export function adminTaxiErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && MESSAGES[error.code]) return MESSAGES[error.code]
  return getErrorMessage(error)
}
