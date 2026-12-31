import { expect, it } from 'vitest'
import { holdResponse, seatView } from './testData'
import { ticketState } from './ticketState'

const seats = (...codes: string[]) => codes.map((seatCode) => seatView({ seatCode }))
const hold = (...codes: string[]) => ({ ...holdResponse(codes), deadline: 0, payDeadline: 0 })
const UNPAID = 'Chưa thanh toán. Ghế được giữ 10 phút sau khi bấm Tiếp tục.'
const base = { hold: null, selected: seats(), notice: null, onSale: true }

it.each([
  [
    'giữ đúng các ghế đang chọn',
    { hold: hold('A01', 'A02'), selected: seats('A02', 'A01') },
    'Đang giữ',
    'Chưa thanh toán. Hết giờ giữ, ghế sẽ mở lại cho khách khác.',
  ],
  [
    'thêm và bỏ',
    { hold: hold('A01', 'A02'), selected: seats('A01', 'A03') },
    'Có thay đổi',
    'Bấm Giữ lại để giữ ghế A03 và trả ghế A02.',
  ],
  [
    'chỉ thêm',
    { hold: hold('A01'), selected: seats('A01', 'A03', 'A04') },
    'Có thay đổi',
    'Bấm Giữ lại để giữ thêm ghế A03, A04.',
  ],
  [
    'chỉ bỏ',
    { hold: hold('A01', 'A02'), selected: seats('A01') },
    'Có thay đổi',
    'Bấm Giữ lại để trả ghế A02.',
  ],
  [
    'bỏ chọn hết',
    { hold: hold('A01', 'A02') },
    'Có thay đổi',
    'Chọn ít nhất một ghế, hoặc bấm Bỏ ghế để trả hết.',
  ],
  [
    'ngừng bán nhưng vẫn đang giữ',
    { hold: hold('A01'), selected: seats('A01'), onSale: false },
    'Đang giữ',
    'Chưa thanh toán. Hết giờ giữ, ghế sẽ mở lại cho khách khác.',
  ],
  ['ngừng bán', { onSale: false }, 'Ngừng bán', 'Chuyến đã ngừng bán vé.'],
  [
    'hết phiên',
    { notice: { kind: 'signedOut' } as const },
    'Hết phiên',
    'Đăng nhập lại để xem ghế bạn đang giữ.',
  ],
  ['hết giờ', { notice: { kind: 'expired' } as const }, 'Hết giờ giữ', UNPAID],
  [
    'hết giờ rồi chọn lại',
    { notice: { kind: 'expired' } as const, selected: seats('A01') },
    'Chưa giữ chỗ',
    UNPAID,
  ],
  ['chưa giữ', { selected: seats('A01') }, 'Chưa giữ chỗ', UNPAID],
])('%s', (_, input, status, note) => {
  expect(ticketState({ ...base, ...input })).toEqual({ status, note })
})
