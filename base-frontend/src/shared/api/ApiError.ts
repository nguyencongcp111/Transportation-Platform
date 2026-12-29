export type ApiErrorKind =
  'network' | 'unauthorized' | 'forbidden' | 'validation' | 'server' | 'other'

type ApiErrorInit = {
  status: number
  title: string
  detail?: string
  type?: string
  /** Stable application error code from the Problem Details body (e.g. EMAIL_ALREADY_EXISTS). */
  code?: string
  body?: unknown
}

/**
 * The single normalized error for every API call, modelled on Spring's
 * ProblemDetail (RFC 9457). Only `apiFetch` creates it.
 */
export class ApiError extends Error {
  override readonly name = 'ApiError'
  readonly status: number
  readonly title: string
  readonly detail?: string
  readonly type?: string
  readonly code?: string
  readonly body?: unknown

  constructor({ status, title, detail, type, code, body }: ApiErrorInit) {
    super(detail ?? title)
    this.status = status
    this.title = title
    this.detail = detail
    this.type = type
    this.code = code
    this.body = body
  }

  get kind(): ApiErrorKind {
    if (this.status === 0) return 'network'
    if (this.status === 401) return 'unauthorized'
    if (this.status === 403) return 'forbidden'
    if (this.status === 400 || this.status === 422) return 'validation'
    if (this.status >= 500) return 'server'
    return 'other'
  }
}

export const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404

const GENERIC_MESSAGE = 'Đã có lỗi xảy ra, vui lòng thử lại.'

/** User-facing Vietnamese message; never exposes technical details of server errors. */
export function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return GENERIC_MESSAGE

  switch (error.kind) {
    case 'network':
      return 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.'
    case 'unauthorized':
      return 'Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn.'
    case 'forbidden':
      return 'Bạn không có quyền thực hiện thao tác này.'
    case 'validation':
      return error.detail ?? 'Dữ liệu gửi lên không hợp lệ.'
    case 'server':
      return 'Máy chủ đang gặp sự cố, vui lòng thử lại sau.'
    case 'other':
      return error.detail ?? error.title
  }
}
