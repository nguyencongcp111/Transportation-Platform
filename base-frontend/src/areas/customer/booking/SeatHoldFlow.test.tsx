import { focusManager } from '@tanstack/react-query'
import { act, screen, waitFor, within } from '@testing-library/react'
import { notifications } from '@mantine/notifications'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authResponse, fakeUser, problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'
import { detail, json, page, STOP_A, STOP_B, trip } from '@/areas/customer/trips/testData'
import { readPendingSelection, savePendingSelection } from './pendingSelection'
import { holdResponse, seatMap, withStatus } from './testData'
import type { SeatHoldResponse } from './types'

const TRIP = '11111111-1111-1111-1111-111111111111'
const URL = `/trips/${TRIP}?origin=${STOP_A.stopId}&destination=${STOP_B.stopId}`
const noContent = () => new Response(null, { status: 204 })
const codeOf = (id: string) => id.replace('seat-', '')
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))
/** As the server sends it now: the deadline fits the seconds left. */
const live = (hold: SeatHoldResponse) => ({
  ...hold,
  expiresAt: new Date(Date.now() + hold.remainingSeconds * 1_000).toISOString(),
})

/** A booking-service that remembers the customer's hold; each part can be replaced by a test. */
function bookingServer(start: { hold?: SeatHoldResponse; onSale?: boolean } = {}) {
  const server = {
    hold: start.hold ?? null,
    onSale: start.onSale ?? true,
    others: [] as string[],
    calls: [] as { method: string; url: string; body?: unknown }[],
    onHold: null as (() => Response | Promise<Response>) | null,
    onCurrent: null as (() => Response | Promise<Response>) | null,
    onSeats: null as (() => Promise<void>) | null,
    onRefresh: null as (() => Response) | null,
    called: (method: string, part: string) =>
      server.calls.filter((c) => c.method === method && c.url.includes(part)),
    extra: async (url: string, init: RequestInit) => {
      const method = init.method ?? 'GET'
      if (url.endsWith('/auth/refresh')) return server.onRefresh?.()
      if (url.endsWith('/auth/login')) return json(authResponse(fakeUser(['customer'])))
      if (url.includes('/trips/search')) return json(page([trip()]))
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
      return url.includes('/trips/1111') ? json(detail()) : undefined
    },
  }
  return server
}

const seatButton = (code: string) =>
  screen.getByRole('button', { name: new RegExp(`^Ghế ${code},`) })
const seatsReady = () => screen.findByRole('button', { name: /^Ghế A01,/ })
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const bar = () => within(screen.getByRole('region', { name: 'Ghế đã chọn và tổng tiền' }))
const ticket = () => within(screen.getByRole('region', { name: 'Vé của bạn' }))
const picked = (code: string) => seatButton(code).getAttribute('aria-pressed') === 'true'
const clock = () => screen.queryByRole('timer')
const comeBackToTheTab = () => {
  act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
  return settle()
}

let toast: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  toast = vi.spyOn(notifications, 'show')
})
afterEach(() => {
  act(() => focusManager.setFocused(undefined))
  vi.useRealTimers()
  sessionStorage.clear()
})

/** Real setTimeout, so user-event and waiting work; only the clock and the intervals are ours. */
const ownTheClock = () =>
  vi.useFakeTimers({ toFake: ['Date', 'performance', 'setInterval', 'clearInterval'] })
const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

describe('chưa đăng nhập', () => {
  it('bấm Tiếp tục thì sang trang đăng nhập và nhớ ghế đã chọn', async () => {
    const server = bookingServer()
    const { user, router } = renderRoute(URL, server)
    await seatsReady()
    await waitFor(() => expect(button('Tiếp tục')).toBeDisabled())
    await user.click(seatButton('A03'))
    await user.click(seatButton('A01'))
    await user.click(button('Tiếp tục'))
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(new URLSearchParams(router.state.location.search).get('redirectTo')).toBe(URL)
    expect(readPendingSelection(TRIP)).toEqual(['seat-A03', 'seat-A01'])
    expect(await screen.findByText('Đăng nhập để giữ ghế A03, A01.')).toBeInTheDocument()
    expect(server.calls).toEqual([])
  })

  it('quay lại sau đăng nhập vẫn còn ghế đã chọn', async () => {
    savePendingSelection(TRIP, ['seat-A03', 'seat-A01'])
    renderRoute(URL, { ...bookingServer(), signedInAs: 'customer' })
    await seatsReady()
    expect(await bar().findByText('A03, A01')).toBeInTheDocument()
    expect(picked('A01')).toBe(true)
    expect(readPendingSelection(TRIP)).toEqual([])
  })
})

describe('giữ chỗ', () => {
  it('giữ xong thì hiện đồng hồ đếm ngược', async () => {
    ownTheClock()
    const server = bookingServer()
    const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
    await seatsReady()
    await user.click(seatButton('A01'))
    await user.click(button('Tiếp tục'))
    expect(await screen.findByRole('timer')).toHaveTextContent('Đang giữ ghế, còn 10:00')
    expect(server.called('POST', '/holds')[0].body).toEqual({
      tripId: TRIP,
      tripSeatIds: ['seat-A01'],
    })
    expect(button('Tiếp tục (sắp có)')).toBeDisabled()
    await pass(1_000)
    expect(clock()).toHaveTextContent('09:59')
    expect(clock()).not.toHaveAttribute('data-urgent')
  })

  it('ghế của mình không bị báo là người khác giữ khi sơ đồ tải lại', async () => {
    const { user } = renderRoute(URL, { ...bookingServer(), signedInAs: 'customer' })
    await seatsReady()
    await user.click(seatButton('A01'))
    await user.click(button('Tiếp tục'))
    await screen.findByRole('timer')
    await comeBackToTheTab()
    expect(picked('A01')).toBe(true)
    expect(seatButton('A01')).toBeEnabled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('sơ đồ tải lại trước khi server trả lời giữ chỗ thì không báo nhầm', async () => {
    const server = bookingServer()
    let answer: (response: Response) => void = () => {}
    server.onHold = () => {
      server.hold = holdResponse(['A01']) // committed, the answer is still on its way
      return new Promise<Response>((resolve) => (answer = resolve))
    }
    const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
    await seatsReady()
    await user.click(seatButton('A01'))
    server.onCurrent = () => new Promise<Response>(() => {}) // and so is the current hold
    await user.click(button('Tiếp tục'))
    await comeBackToTheTab()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await act(async () => answer(json(live(server.hold!), 201)))
    expect(await screen.findByRole('timer')).toBeInTheDocument()
    expect(picked('A01')).toBe(true)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('đang gửi yêu cầu giữ thì khoá ghế', async () => {
    const server = bookingServer()
    let answer: (response: Response) => void = () => {}
    server.onHold = () => new Promise<Response>((resolve) => (answer = resolve))
    const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
    await seatsReady()
    await user.click(seatButton('A01'))
    await user.click(button('Tiếp tục'))
    expect(seatButton('A02')).toBeDisabled()
    expect(seatButton('A02')).toHaveAttribute('data-state', 'free')
    server.hold = holdResponse(['A01'])
    await act(async () => answer(json(live(server.hold!), 201)))
    await screen.findByRole('timer')
    expect(seatButton('A02')).toBeEnabled()
  })

  it('câu trả lời cũ "chưa giữ ghế nào" tới muộn không xoá lượt giữ mới', async () => {
    const server = bookingServer()
    const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
    await seatsReady()
    await user.click(seatButton('A01'))
    let late: (response: Response) => void = () => {}
    server.onCurrent = () => new Promise<Response>((resolve) => (late = resolve))
    await comeBackToTheTab()
    await user.click(button('Tiếp tục'))
    await screen.findByRole('timer')
    late(noContent())
    await settle()
    expect(clock()).toBeInTheDocument()
    expect(picked('A01')).toBe(true)
  })

  it('bị giành ghế lúc giữ thì báo và bỏ đúng ghế đó', async () => {
    const server = bookingServer()
    server.onHold = () => {
      server.others = ['A01']
      return problem(409, 'SEAT_UNAVAILABLE', {
        unavailableSeats: [{ tripSeatId: 'seat-A01', seatCode: 'A01' }],
      })
    }
    const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
    await seatsReady()
    await user.click(seatButton('A01'))
    await user.click(seatButton('A02'))
    await user.click(button('Tiếp tục'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ghế A01 vừa có người giữ, vui lòng chọn ghế khác.',
    )
    expect(bar().getByText('A02')).toBeInTheDocument()
    await waitFor(() => expect(seatButton('A01')).toBeDisabled())
    expect(clock()).not.toBeInTheDocument()
    expect(toast).not.toHaveBeenCalled()
  })

  it('server lỗi thì báo trên sơ đồ và giữ nguyên ghế đã chọn', async () => {
    const server = bookingServer()
    server.onHold = () => problem(500, 'INTERNAL_ERROR')
    const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
    await seatsReady()
    await user.click(seatButton('A01'))
    await user.click(button('Tiếp tục'))
    expect(await screen.findByRole('alert')).toHaveTextContent(/^Chưa giữ được chỗ/)
    expect(picked('A01')).toBe(true)
    expect(button('Tiếp tục')).toBeEnabled()
    expect(toast).not.toHaveBeenCalled()
  })

  it('tài khoản không phải khách hàng thì báo, không gọi server', async () => {
    const server = bookingServer()
    const { user } = renderRoute(URL, { ...server, signedInAs: 'provider' })
    await seatsReady()
    await user.click(seatButton('A01'))
    await user.click(button('Tiếp tục'))
    expect(await screen.findByRole('alert')).toHaveTextContent('tài khoản khách hàng')
    expect(server.calls).toEqual([])
  })
})

describe('đang giữ chỗ', () => {
  it('mở lại trang thì ghế đang giữ vẫn được chọn và đồng hồ chạy tiếp', async () => {
    const hold = holdResponse(['A01', 'B01'], { remainingSeconds: 42 })
    renderRoute(URL, { ...bookingServer({ hold }), signedInAs: 'customer' })
    await seatsReady()
    expect(await bar().findByText('A01, B01')).toBeInTheDocument()
    expect(clock()).toHaveTextContent(/00:4\d/)
    expect(clock()).toHaveAttribute('data-urgent')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('đổi ghế rồi bấm Giữ lại thì giữ đúng các ghế mới', async () => {
    const server = bookingServer({ hold: holdResponse(['A01', 'A02']) })
    const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
    await screen.findByRole('timer')
    await user.click(seatButton('A01'))
    await user.click(seatButton('A03'))
    await user.click(button('Giữ lại'))
    await waitFor(() => expect(button('Tiếp tục (sắp có)')).toBeDisabled())
    expect(server.called('POST', '/holds')[0].body).toEqual({
      tripId: TRIP,
      tripSeatIds: ['seat-A02', 'seat-A03'],
    })
    expect(picked('A01')).toBe(false)
    await waitFor(() => expect(seatButton('A01')).toBeEnabled())
  })

  it('đổi ghế khi đang giữ thì vé nói giữ gì, trả gì', async () => {
    const server = bookingServer({ hold: holdResponse(['A01', 'A02']) })
    const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
    await screen.findByRole('timer')
    expect(ticket().getByText('Đang giữ')).toBeInTheDocument()
    await user.click(seatButton('A01'))
    await user.click(seatButton('A03'))
    expect(ticket().getByText('Có thay đổi')).toBeInTheDocument()
    expect(ticket().getByText('Bấm Giữ lại để giữ ghế A03 và trả ghế A01.')).toBeInTheDocument()
  })

  it('bỏ chọn hết trên sơ đồ thì chưa giữ lại được, lượt giữ vẫn còn', async () => {
    const { user } = renderRoute(URL, {
      ...bookingServer({ hold: holdResponse(['A01']) }),
      signedInAs: 'customer',
    })
    await screen.findByRole('timer')
    await user.click(seatButton('A01'))
    expect(button('Giữ lại')).toBeDisabled()
    expect(clock()).toBeInTheDocument()
  })

  it('hết giờ thì báo trên sơ đồ, bỏ chọn và tải lại sơ đồ', async () => {
    ownTheClock()
    const server = bookingServer({ hold: holdResponse(['A01'], { remainingSeconds: 2 }) })
    renderRoute(URL, { ...server, signedInAs: 'customer' })
    await screen.findByRole('timer')
    server.hold = null
    await pass(3_500)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hết thời gian giữ chỗ, vui lòng chọn lại ghế.',
    )
    expect(bar().getByText('Chưa chọn ghế')).toBeInTheDocument()
    expect(clock()).not.toBeInTheDocument()
    await waitFor(() => expect(seatButton('A01')).toBeEnabled())
    expect(picked('A01')).toBe(false)
  })

  it('chuyến ngừng bán trong lúc giữ thì các ghế đang giữ vẫn còn', async () => {
    renderRoute(URL, {
      ...bookingServer({ hold: holdResponse(['A01']), onSale: false }),
      signedInAs: 'customer',
    })
    await screen.findByRole('timer')
    expect(bar().getByText('A01')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('ghế bạn đang giữ vẫn còn hiệu lực')
  })
})

describe('bỏ ghế', () => {
  const holdingFour = async () => {
    const server = bookingServer({
      hold: holdResponse(['A01', 'A02', 'A03', 'A04'], { remainingSeconds: 300 }),
    })
    const view = renderRoute(URL, { ...server, signedInAs: 'customer' })
    await screen.findByRole('timer')
    await view.user.click(button('Bỏ ghế'))
    return { server, ...view }
  }

  it('chọn 2 trên 4 ghế để bỏ, đồng hồ không đổi', async () => {
    const { server, user } = await holdingFour()
    expect(button('Bỏ 0 ghế đã chọn')).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: /^A01/ }))
    await user.click(screen.getByRole('checkbox', { name: /^A03/ }))
    await user.click(button('Bỏ 2 ghế đã chọn'))
    expect(await bar().findByText('A02, A04')).toBeInTheDocument()
    expect(server.called('DELETE', '/holds')[0].url).toMatch(
      /\/holds\/hold-1\/seats\?tripSeatId=seat-A01&tripSeatId=seat-A03$/,
    )
    expect(clock()).toHaveTextContent(/0(5:00|4:5\d)/)
    expect(button(/^Bỏ ghế/)).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await waitFor(() => expect(seatButton('A01')).toBeEnabled())
    expect(button('Tiếp tục (sắp có)')).toBeDisabled()
  })

  it('bỏ toàn bộ', async () => {
    const { server, user } = await holdingFour()
    await user.click(button('Bỏ toàn bộ'))
    expect(await bar().findByText('Chưa chọn ghế')).toBeInTheDocument()
    expect(server.called('DELETE', '/holds')[0].url).toMatch(/\/holds\/hold-1$/)
    expect(clock()).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Bỏ ghế' })).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

/** A gate the test opens itself: whatever waits for it answers only then. */
function gate() {
  let open: () => void = () => {}
  const opened = new Promise<void>((resolve) => (open = resolve))
  return { opened, open }
}
const letThrough = (g: { open: () => void }) => {
  g.open()
  return settle()
}

describe('sơ đồ và lượt giữ trả lời không cùng lúc', () => {
  it.each(['sơ đồ', 'lượt giữ'])(
    'giữ được nhưng mất câu trả lời, %s về trước: không báo nhầm, vẫn thấy lượt giữ',
    async (first) => {
      const server = bookingServer()
      const seats = gate()
      const current = gate()
      server.onHold = () => {
        server.hold = holdResponse(['A01'])
        server.onSeats = () => seats.opened
        server.onCurrent = () => current.opened.then(() => json(live(server.hold!)))
        return problem(500, 'INTERNAL_ERROR')
      }
      const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
      await seatsReady()
      await user.click(seatButton('A01'))
      await user.click(button('Tiếp tục'))
      await settle()
      await letThrough(first === 'sơ đồ' ? seats : current)
      expect(screen.queryByText(/vừa có người giữ/)).not.toBeInTheDocument()
      await letThrough(first === 'sơ đồ' ? current : seats)
      expect(await screen.findByRole('timer')).toBeInTheDocument()
      expect(picked('A01')).toBe(true)
      await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    },
  )

  it('ghế vừa giữ ở tab khác không bị báo là người khác giữ', async () => {
    const server = bookingServer()
    const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
    await seatsReady()
    await user.click(seatButton('A01'))
    const current = gate()
    server.hold = holdResponse(['A01'])
    server.onCurrent = () => current.opened.then(() => json(live(server.hold!)))
    await comeBackToTheTab()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await letThrough(current)
    expect(await screen.findByRole('timer')).toBeInTheDocument()
    expect(picked('A01')).toBe(true)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('ghế vừa bỏ ở tab khác không bị báo là người khác giữ', async () => {
    const server = bookingServer({ hold: holdResponse(['A01', 'A02']) })
    renderRoute(URL, { ...server, signedInAs: 'customer' })
    await screen.findByRole('timer')
    const seats = gate()
    server.hold = holdResponse(['A02'])
    server.onSeats = () => seats.opened
    await comeBackToTheTab()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await letThrough(seats)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(seatButton('A01')).toBeEnabled()
  })
})

describe('phiên đăng nhập', () => {
  it('hết phiên lúc đang giữ thì mời đăng nhập lại, không báo người khác giữ', async () => {
    const server = bookingServer({ hold: holdResponse(['A01']) })
    const { user, router } = renderRoute(URL, { ...server, signedInAs: 'customer' })
    await screen.findByRole('timer')
    server.onCurrent = () => problem(401, 'UNAUTHORIZED')
    server.onRefresh = () => problem(401, 'INVALID_REFRESH_TOKEN')
    await comeBackToTheTab()
    expect(await screen.findByRole('alert')).toHaveTextContent('Đăng nhập lại để tiếp tục')
    expect(screen.queryByText(/vừa có người giữ/)).not.toBeInTheDocument()
    await user.click(button('Đăng nhập lại'))
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(new URLSearchParams(router.state.location.search).get('redirectTo')).toBe(URL)
  })

  it('hết phiên thì vé ghi Hết phiên', async () => {
    const server = bookingServer({ hold: holdResponse(['A01']) })
    renderRoute(URL, { ...server, signedInAs: 'customer' })
    await screen.findByRole('timer')
    server.onCurrent = () => problem(401, 'UNAUTHORIZED')
    server.onRefresh = () => problem(401, 'INVALID_REFRESH_TOKEN')
    await comeBackToTheTab()
    expect(await screen.findByText('Hết phiên')).toBeInTheDocument()
    expect(ticket().getByText('Đăng nhập lại để xem ghế bạn đang giữ.')).toBeInTheDocument()
  })

  it('hết phiên rồi trang vẽ lại thì lời mời đăng nhập lại vẫn còn', async () => {
    const server = bookingServer({ hold: holdResponse(['A01']) })
    const { router } = renderRoute(URL, { ...server, signedInAs: 'customer' })
    await screen.findByRole('timer')
    server.onCurrent = () => problem(401, 'UNAUTHORIZED')
    server.onRefresh = () => problem(401, 'INVALID_REFRESH_TOKEN')
    await comeBackToTheTab()
    await act(() => router.navigate(URL, { replace: true }))
    await settle()
    expect(screen.getByRole('alert')).toHaveTextContent('Đăng nhập lại để tiếp tục')
  })

  it('identity tạm lỗi thì vẫn đăng nhập và vẫn thấy lượt giữ', async () => {
    const server = bookingServer({ hold: holdResponse(['A01']) })
    renderRoute(URL, { ...server, signedInAs: 'customer' })
    await screen.findByRole('timer')
    server.onCurrent = () => problem(401, 'UNAUTHORIZED')
    server.onRefresh = () => problem(503, 'SERVICE_UNAVAILABLE')
    await comeBackToTheTab()
    expect(clock()).toBeInTheDocument()
    expect(picked('A01')).toBe(true)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('đăng nhập giữa chừng rồi bấm Kết quả tìm chuyến vẫn về kết quả', async () => {
    const results = `/search?origin=${STOP_A.stopId}&destination=${STOP_B.stopId}&date=2099-12-17&passengers=2&sort=PRICE_ASC`
    const { user, router } = renderRoute(results, bookingServer())
    await user.click(await screen.findByRole('link', { name: /Đặt vé/ }))
    await user.click(await seatsReady())
    await user.click(button('Tiếp tục'))
    await user.type(await screen.findByLabelText('Email'), 'a@mail.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'Secret123')
    await user.click(button('Đăng nhập'))
    await seatsReady()
    await user.click(screen.getByRole('link', { name: 'Kết quả tìm chuyến' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/search'))
    expect(router.state.location.search).toBe(results.slice('/search'.length))
  })
})

it('lỗi từ server không hiện chữ tiếng Anh', async () => {
  const server = bookingServer()
  server.onHold = () =>
    problem(422, 'VALIDATION_ERROR', { detail: 'Choose at least one seat, each only once.' })
  const { user } = renderRoute(URL, { ...server, signedInAs: 'customer' })
  await seatsReady()
  await user.click(seatButton('A01'))
  await user.click(button('Tiếp tục'))
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(/^Chưa giữ được chỗ/)
  expect(alert).not.toHaveTextContent('Choose')
})
