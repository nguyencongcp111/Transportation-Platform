import { authResponse, fakeUser, problem } from './authServer'
import { detail, json, page, trip } from '@/areas/customer/trips/testData'
import { bookingResponse, summaryPage } from '@/areas/customer/booking/order/testData'
import type {
  BookingGroup,
  BookingResponse,
  BookingSummary,
} from '@/areas/customer/booking/order/types'
import { holdResponse, seatMap, withStatus } from '@/areas/customer/booking/testData'
import type { SeatHoldResponse } from '@/areas/customer/booking/types'

export const noContent = () => new Response(null, { status: 204 })
const codeOf = (id: string) => id.replace('seat-', '')

/** As the server sends it now: the deadline fits the seconds left. */
export const live = (hold: SeatHoldResponse) => ({
  ...hold,
  expiresAt: new Date(Date.now() + hold.remainingSeconds * 1_000).toISOString(),
})

/** A booking-service that remembers the customer's hold; each part can be replaced by a test. */
export function bookingServer(
  start: { hold?: SeatHoldResponse; booking?: BookingResponse; onSale?: boolean } = {},
) {
  const server = {
    hold: start.hold ?? null,
    booking: start.booking ?? null,
    onSale: start.onSale ?? true,
    others: [] as string[],
    calls: [] as { method: string; url: string; body?: unknown; key?: string | null }[],
    onHold: null as (() => Response | Promise<Response>) | null,
    onCurrent: null as (() => Response | Promise<Response>) | null,
    onSeats: null as (() => Promise<void>) | null,
    onRefresh: null as (() => Response) | null,
    onRelease: null as (() => Response | Promise<Response>) | null,
    onCreate: null as (() => Response | Promise<Response>) | null,
    onBooking: null as (() => Response | Promise<Response>) | null,
    onPay: null as (() => Response | Promise<Response>) | null,
    /** The customer's bookings, by group. */
    list: {} as Partial<Record<BookingGroup, BookingSummary[]>>,
    onList: null as ((query: URLSearchParams) => Response | Promise<Response>) | null,
    /** The trip itself, as the trip service has it. */
    trip: detail(),
    called: (method: string, part: string) =>
      server.calls.filter((c) => c.method === method && c.url.includes(part)),
    extra: async (url: string, init: RequestInit) => {
      const method = init.method ?? 'GET'
      if (url.endsWith('/auth/refresh')) return server.onRefresh?.()
      if (url.endsWith('/auth/login')) return json(authResponse(fakeUser(['customer'])))
      if (url.includes('/trips/search')) return json(page([trip()]))
      if (url.includes('/bookings')) {
        const headers = new Headers(init.headers)
        const body: unknown = init.body ? JSON.parse(String(init.body)) : undefined
        server.calls.push({ method, url, body, key: headers.get('Idempotency-Key') })
        if (url.endsWith('/payments')) return server.onPay?.()
        if (method === 'GET' && url.includes('/bookings?')) {
          const query = new globalThis.URL(url, 'http://x').searchParams
          if (server.onList) return server.onList(query)
          return json(summaryPage(server.list[query.get('group') as BookingGroup] ?? []))
        }
        if (method === 'GET') {
          if (server.onBooking) return server.onBooking()
          return server.booking ? json(server.booking) : problem(404, 'BOOKING_NOT_FOUND')
        }
        if (server.onCreate) return server.onCreate()
        server.booking = bookingResponse()
        server.hold = { ...server.hold!, bookingId: server.booking.bookingId }
        return json(server.booking, 201)
      }
      if (url.includes('/holds')) {
        const body = init.body
          ? (JSON.parse(String(init.body)) as { tripSeatIds: string[] })
          : undefined
        server.calls.push({ method, url, body })
        if (method === 'POST') {
          if (server.onHold) return server.onHold()
          server.hold = holdResponse(body!.tripSeatIds.map(codeOf), {
            holdId: `hold-${server.called('POST', '/holds').length}`,
          })
          return json(live(server.hold), 201)
        }
        if (method === 'DELETE') {
          if (server.onRelease) return server.onRelease()
          const dropped = new globalThis.URL(url, 'http://x').searchParams.getAll('tripSeatId')
          const left = dropped.length
            ? server.hold!.seats.filter((s) => !dropped.includes(s.tripSeatId))
            : []
          server.hold = left.length
            ? holdResponse(
                left.map((s) => s.seatCode),
                {
                  holdId: server.hold!.holdId,
                  remainingSeconds: server.hold!.remainingSeconds,
                },
              )
            : null
          return server.hold ? json(live(server.hold)) : noContent()
        }
        if (server.onCurrent) return server.onCurrent()
        return server.hold ? json(live(server.hold)) : noContent()
      }
      if (url.endsWith('/seats')) {
        await server.onSeats?.()
        const mine = server.hold?.seats.map((s) => s.seatCode) ?? []
        return json(
          withStatus(seatMap({ onSale: server.onSale }), 'HELD', ...mine, ...server.others),
        )
      }
      return url.includes('/trips/1111') ? json(server.trip) : undefined
    },
  }
  return server
}
