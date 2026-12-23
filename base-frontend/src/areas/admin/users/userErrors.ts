import { ApiError, getErrorMessage } from '@/shared/api/ApiError'

const MESSAGES: Record<string, string> = {
  USER_NOT_FOUND: 'Không tìm thấy tài khoản.',
  ROLE_NOT_GRANTABLE: 'Vai trò này không gán hoặc gỡ được ở đây.',
  CANNOT_CHANGE_OWN_ACCOUNT: 'Không thể tự thay đổi tài khoản của mình.',
  FORBIDDEN: 'Bạn không còn quyền quản trị.',
}

export const userErrorMessage = (error: unknown): string =>
  (error instanceof ApiError && error.code && MESSAGES[error.code]) || getErrorMessage(error)
