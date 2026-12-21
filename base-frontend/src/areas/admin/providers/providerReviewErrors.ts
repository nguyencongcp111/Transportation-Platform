import { ApiError, getErrorMessage } from '@/shared/api/ApiError'

const MESSAGES: Record<string, string> = {
  PROVIDER_NOT_PENDING: 'Hồ sơ đã được xử lý bởi người khác.',
  PROVIDER_APPLICATION_CHANGED: 'Nhà xe vừa sửa hồ sơ. Vui lòng xem lại trước khi duyệt.',
  PROVIDER_NOT_FOUND: 'Không tìm thấy nhà xe.',
  IDENTITY_UNAVAILABLE: 'Chưa cấp được quyền nhà xe, vui lòng thử lại.',
}

/** Vietnamese message for provider review errors, by stable error code. */
export function providerReviewErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && MESSAGES[error.code]) return MESSAGES[error.code]
  return getErrorMessage(error)
}
