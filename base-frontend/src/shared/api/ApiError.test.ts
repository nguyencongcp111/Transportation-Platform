import { expect, it } from 'vitest'
import { ApiError, getErrorMessage } from './ApiError'

const err = (status: number, detail?: string) => new ApiError({ status, title: 'T', detail })

it.each([
  [0, 'network'],
  [400, 'validation'],
  [401, 'unauthorized'],
  [403, 'forbidden'],
  [404, 'other'],
  [409, 'other'],
  [422, 'validation'],
  [500, 'server'],
  [503, 'server'],
] as const)('status %i → kind %s', (status, kind) => {
  expect(err(status).kind).toBe(kind)
})

it('getErrorMessage phân biệt 401, 403, validation, server', () => {
  expect(getErrorMessage(err(401, 'x'))).toBe('Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn.')
  expect(getErrorMessage(err(403, 'x'))).toBe('Bạn không có quyền thực hiện thao tác này.')
  expect(getErrorMessage(err(422, 'Số ghế phải lớn hơn 0'))).toBe('Số ghế phải lớn hơn 0')
  expect(getErrorMessage(err(400))).toBe('Dữ liệu gửi lên không hợp lệ.')
  expect(getErrorMessage(err(500, 'NullPointerException at ...'))).toBe(
    'Máy chủ đang gặp sự cố, vui lòng thử lại sau.',
  )
  expect(getErrorMessage(err(0))).toBe(
    'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.',
  )
  expect(getErrorMessage(err(409, 'Ghế đã được giữ'))).toBe('Ghế đã được giữ')
  expect(getErrorMessage(new ApiError({ status: 404, title: 'Not Found' }))).toBe('Not Found')
  expect(getErrorMessage(new Error('stack trace nội bộ'))).toBe(
    'Đã có lỗi xảy ra, vui lòng thử lại.',
  )
})

it('message là detail hoặc title', () => {
  expect(err(409, 'Ghế đã được giữ').message).toBe('Ghế đã được giữ')
  expect(err(409).message).toBe('T')
  expect(err(409)).toBeInstanceOf(Error)
})
