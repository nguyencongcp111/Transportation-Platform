import { ApiError, getErrorMessage } from '@/shared/api/ApiError'

const MESSAGES: Record<string, string> = {
  PROVIDER_ACCESS_DENIED: 'Tài khoản chưa thuộc nhà xe đã được duyệt.',
  ROUTE_NOT_FOUND: 'Không tìm thấy tuyến.',
  ROUTE_IN_USE: 'Tuyến đang có chuyến mở bán, không đổi được điểm dừng.',
  STOP_NOT_FOUND: 'Có điểm dừng không còn tồn tại, vui lòng chọn lại.',
  STOP_ALREADY_EXISTS: 'Điểm dừng này đã có, hãy chọn trong danh sách.',
  SEAT_CLASS_NOT_FOUND: 'Không tìm thấy hạng ghế.',
  SEAT_CLASS_NAME_TAKEN: 'Đã có hạng ghế cùng tên.',
  VEHICLE_TYPE_NOT_FOUND: 'Không tìm thấy loại xe.',
  VEHICLE_TYPE_NAME_TAKEN: 'Đã có loại xe cùng tên.',
  SEAT_LAYOUT_NOT_FOUND: 'Không tìm thấy sơ đồ ghế.',
  SEAT_NOT_FOUND: 'Có ghế không thuộc sơ đồ này.',
  SEAT_LAYOUT_IN_USE: 'Sơ đồ đang dùng cho chuyến mở bán, không đổi được tên ghế và hạng ghế.',
  SEAT_COUNT_EXCEEDS_GRID: 'Số ghế vượt quá số hàng × số cột.',
  SEAT_CODE_TAKEN: 'Tên ghế này đã có trong sơ đồ.',
  VEHICLE_NOT_FOUND: 'Không tìm thấy xe.',
  PLATE_ALREADY_REGISTERED: 'Biển số này đã được đăng ký.',
  VEHICLE_IN_USE: 'Xe đang có chuyến mở bán, không đổi được sơ đồ ghế.',
}

/** Vietnamese message for provider catalog errors, by stable error code. */
export function catalogErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && MESSAGES[error.code]) return MESSAGES[error.code]
  return getErrorMessage(error)
}

export const hasCode = (error: unknown, code: string) =>
  error instanceof ApiError && error.code === code
