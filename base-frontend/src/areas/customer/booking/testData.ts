import type { SeatHoldResponse, TripSeatMap, TripSeatView } from './types'

const LOWER = { seatClassId: 'c1', seatClassName: 'Giường nằm tầng dưới', price: 250000 }
const UPPER = { seatClassId: 'c2', seatClassName: 'Giường nằm tầng trên', price: 220000 }

export function seatView(overrides: Partial<TripSeatView> = {}): TripSeatView {
  const seatCode = overrides.seatCode ?? 'A01'
  return {
    tripSeatId: `seat-${seatCode}`,
    seatCode,
    deck: 1,
    rowNo: 1,
    colNo: 1,
    ...LOWER,
    status: 'AVAILABLE',
    ...overrides,
  }
}

/** Two decks: A01–A04 on deck 1 (2 × 2), B01–B02 on deck 2. Same tripId as `detail()` in trips/testData. */
export function seatMap(overrides: Partial<TripSeatMap> = {}): TripSeatMap {
  return {
    tripId: '11111111-1111-1111-1111-111111111111',
    inventoryStatus: 'OPEN',
    onSale: true,
    maxSeatsPerBooking: 5,
    seats: [
      seatView({ seatCode: 'A01', rowNo: 1, colNo: 1 }),
      seatView({ seatCode: 'A02', rowNo: 1, colNo: 2 }),
      seatView({ seatCode: 'A03', rowNo: 2, colNo: 1 }),
      seatView({ seatCode: 'A04', rowNo: 2, colNo: 2 }),
      seatView({ seatCode: 'B01', deck: 2, rowNo: 1, colNo: 1, ...UPPER }),
      seatView({ seatCode: 'B02', deck: 2, rowNo: 1, colNo: 2, ...UPPER }),
    ],
    ...overrides,
  }
}

/** Marks the seats with these codes with a new status. */
export function withStatus(
  map: TripSeatMap,
  status: TripSeatView['status'],
  ...codes: string[]
): TripSeatMap {
  return {
    ...map,
    seats: map.seats.map((s) => (codes.includes(s.seatCode) ? { ...s, status } : s)),
  }
}

/** What the server answers for a hold on these seats of `seatMap()`. */
export function holdResponse(
  codes: string[] = ['A01'],
  overrides: Partial<SeatHoldResponse> = {},
): SeatHoldResponse {
  const seats = seatMap()
    .seats.filter((s) => codes.includes(s.seatCode))
    .map(({ tripSeatId, seatCode, seatClassName, price }) => ({
      tripSeatId,
      seatCode,
      seatClassName,
      price,
    }))
  return {
    holdId: 'hold-1',
    tripId: '11111111-1111-1111-1111-111111111111',
    expiresAt: '2026-12-16T03:10:00Z',
    remainingSeconds: 600,
    seats,
    subtotal: seats.reduce((sum, s) => sum + s.price, 0),
    paySecondsLeft: Math.max(0, (overrides.remainingSeconds ?? 600) - 60),
    bookingId: null,
    ...overrides,
  }
}
