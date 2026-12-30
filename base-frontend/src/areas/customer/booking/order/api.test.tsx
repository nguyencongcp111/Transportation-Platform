import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { json } from '@/areas/customer/trips/testData'
import { ApiError } from '@/shared/api/ApiError'
import { createQueryClient } from '@/shared/api/queryClient'
import { currentHoldKey } from '@/areas/customer/booking/api'
import { bookingRefreshMs, useBooking, useCreateBooking } from './api'
import { bookingErrorMessage, pendingBookingFrom } from './bookingErrors'
import { bookingResponse, paymentResponse } from './testData'

afterEach(() => vi.unstubAllGlobals())

const input = { holdId: 'hold-1', pickupStopId: 'p1', dropoffStopId: 'd1', passengers: [] }

function setup(fetchMock: typeof fetch) {
  vi.stubGlobal('fetch', fetchMock)
  const client = createQueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return wrapper
}

it('gửi khoá chống tạo trùng, xong thì có sẵn đơn để mở', async () => {
  const fetchMock = vi.fn<typeof fetch>(async () => json(bookingResponse(), 201))
  const wrapper = setup(fetchMock)
  const { result } = renderHook(
    () => ({ create: useCreateBooking(), booking: useBooking('booking-1') }),
    { wrapper },
  )
  await act(() => result.current.create.mutateAsync({ key: 'key-1', input }))
  const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
  expect(String(post[0])).toMatch(/\/bookings$/)
  expect(new Headers(post[1]!.headers).get('Idempotency-Key')).toBe('key-1')
  expect(JSON.parse(String(post[1]!.body))).toEqual(input)
  await waitFor(() => expect(result.current.booking.data?.bookingCode).toBe('XK7M2Q9P'))
  expect(result.current.booking.data?.payDeadline).toBeGreaterThan(performance.now())
})

it('đơn không còn chờ tiền thì quên lượt giữ của nó', async () => {
  let status: 'PENDING_PAYMENT' | 'CONFIRMED' = 'PENDING_PAYMENT'
  const fetchMock = vi.fn<typeof fetch>(async () => json(bookingResponse({ status })))
  vi.stubGlobal('fetch', fetchMock)
  const client = createQueryClient()
  const holdKey = currentHoldKey(bookingResponse().tripId)
  client.setQueryData(holdKey, { bookingId: 'booking-1' })
  const { result } = renderHook(() => useBooking('booking-1'), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
  await waitFor(() => expect(result.current.data).toBeDefined())
  expect(client.getQueryData(holdKey)).toEqual({ bookingId: 'booking-1' })
  status = 'CONFIRMED'
  await act(() => result.current.refetch())
  expect(client.getQueryData(holdKey)).toBeNull()
  // A newer hold on the same trip is none of this booking's business.
  client.setQueryData(holdKey, { bookingId: null })
  await act(() => result.current.refetch())
  expect(client.getQueryData(holdKey)).toEqual({ bookingId: null })
})

it('hỏi lại đúng nhịp', () => {
  const ended = Date.parse(bookingResponse().expiresAt)
  const expired = { status: 'EXPIRED', payment: paymentResponse() } as const
  expect(bookingRefreshMs(bookingResponse(), ended)).toBe(2_000)
  expect(bookingRefreshMs(bookingResponse(expired), ended + 60_000)).toBe(5_000)
  expect(bookingRefreshMs(bookingResponse({ status: 'CONFIRMED' }), ended)).toBe(false)
  expect(bookingRefreshMs(bookingResponse({ status: 'EXPIRED' }), ended)).toBe(false)
  expect(bookingRefreshMs(undefined, ended)).toBe(false)
})

it('đơn hết hạn thì không hỏi mãi về khoản tiền không bao giờ tới', () => {
  const ended = Date.parse(bookingResponse().expiresAt)
  const pending = bookingResponse({ status: 'EXPIRED', payment: paymentResponse() })
  expect(bookingRefreshMs(pending, ended + 21 * 60_000)).toBe(false)
  const neverSent = paymentResponse({ gatewayTransactionRef: null, qrPayload: null })
  expect(bookingRefreshMs({ ...pending, payment: neverSent }, ended)).toBe(false)
})

it('còn hỏi lại khi tiền đang được hoàn', () => {
  const ended = Date.parse(bookingResponse().expiresAt)
  const withRefund = (status: 'PENDING' | 'SUCCEEDED' | 'MANUAL_REVIEW') =>
    bookingRefreshMs(
      bookingResponse({
        status: 'EXPIRED',
        payment: paymentResponse({ status: 'SUCCEEDED' }),
        refund: { status, reason: 'LATE_PAYMENT', amount: 550000 },
      }),
      ended + 60 * 60_000,
    )
  expect(withRefund('PENDING')).toBe(5_000)
  expect(withRefund('SUCCEEDED')).toBe(false)
  // A person has to look at it; that takes longer than anyone waits on the page.
  expect(withRefund('MANUAL_REVIEW')).toBe(false)
})

it('đọc đơn đang chờ từ lỗi 409', () => {
  const error = (code: string, body: unknown) =>
    new ApiError({ status: 409, title: 'Conflict', code, body })
  expect(pendingBookingFrom(error('BOOKING_PENDING', { bookingId: 'b1' }))).toBe('b1')
  expect(pendingBookingFrom(error('BOOKING_PENDING', null))).toBeNull()
  expect(pendingBookingFrom(error('HOLD_EXPIRED', { bookingId: 'b1' }))).toBeNull()
  expect(pendingBookingFrom(new Error('x'))).toBeNull()
})

it('không để lộ câu tiếng Anh của server', () => {
  const of = (status: number, code?: string) =>
    bookingErrorMessage(new ApiError({ status, title: 'Conflict', detail: 'English', code }))
  expect(of(503, 'PAYMENT_GATEWAY_UNAVAILABLE')).toBe('Chưa kết nối được cổng thanh toán.')
  expect(of(409, 'BOOKING_EXPIRED')).toBe('Đã hết giờ thanh toán.')
  expect(of(409, 'SOMETHING_NEW')).not.toContain('English')
  expect(of(422, 'VALIDATION_ERROR')).not.toContain('English')
  expect(of(0)).toMatch(/Không thể kết nối/)
})
