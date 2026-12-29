import type { Notice } from './picking'
import type { SeatHold, TripSeatView } from './types'

export const HELD_NOTE = 'Chưa thanh toán. Hết giờ giữ, ghế sẽ mở lại cho khách khác.'
const UNPAID = 'Chưa thanh toán. Ghế được giữ 10 phút sau khi bấm Tiếp tục.'

/** What the ticket says about the seats: never leaves the customer thinking they are already bought. */
export function ticketState({
  hold,
  selected,
  notice,
  onSale,
}: {
  hold: SeatHold | null
  selected: readonly Pick<TripSeatView, 'tripSeatId' | 'seatCode'>[]
  notice: Notice | null
  onSale: boolean
}): { status: string; note: string } {
  if (hold?.bookingId) {
    return { status: 'Chờ thanh toán', note: 'Ghế đang nằm trong đơn chờ thanh toán.' }
  }
  if (hold) {
    const held = new Set(hold.seats.map((s) => s.tripSeatId))
    const picked = new Set(selected.map((s) => s.tripSeatId))
    const added = selected.filter((s) => !held.has(s.tripSeatId)).map((s) => s.seatCode)
    const dropped = hold.seats.filter((s) => !picked.has(s.tripSeatId)).map((s) => s.seatCode)
    if (!added.length && !dropped.length) {
      return { status: 'Đang giữ', note: HELD_NOTE }
    }
    return { status: 'Có thay đổi', note: changeNote(added, dropped, selected.length === 0) }
  }
  if (!onSale) return { status: 'Ngừng bán', note: 'Chuyến đã ngừng bán vé.' }
  if (notice?.kind === 'signedOut') {
    return { status: 'Hết phiên', note: 'Đăng nhập lại để xem ghế bạn đang giữ.' }
  }
  if (notice?.kind === 'expired' && !selected.length) return { status: 'Hết giờ giữ', note: UNPAID }
  return { status: 'Chưa giữ chỗ', note: UNPAID }
}

function changeNote(added: string[], dropped: string[], nothingPicked: boolean): string {
  if (nothingPicked) return 'Chọn ít nhất một ghế, hoặc bấm Bỏ ghế để trả hết.'
  const give = `trả ghế ${dropped.join(', ')}`
  if (!added.length) return `Bấm Giữ lại để ${give}.`
  return dropped.length
    ? `Bấm Giữ lại để giữ ghế ${added.join(', ')} và ${give}.`
    : `Bấm Giữ lại để giữ thêm ghế ${added.join(', ')}.`
}
