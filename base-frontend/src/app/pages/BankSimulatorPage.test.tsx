import { act, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'

const URL = '/bank-simulator/SIM-1'
const NOTE = 'Đã gửi kết quả. Bạn có thể quay lại trang thanh toán.'
const button = (name: string) => screen.getByRole('button', { name })
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function bank(payment: Record<string, unknown> = {}) {
  const server = {
    sent: [] as unknown[],
    onSend: () => new Response(null, { status: 202 }),
    onGet: () =>
      json({
        gatewayTransactionRef: 'SIM-1',
        amount: 500000,
        description: 'Dat ve XK7M2Q9P',
        status: 'PENDING',
        remainingSeconds: 500,
        ...payment,
      }),
    extra: (url: string, init: RequestInit) => {
      if (url.endsWith('/simulator/payments/SIM-1')) return server.onGet()
      if (url.endsWith('/simulator/payments/SIM-1/result')) {
        server.sent.push(JSON.parse(String(init.body)))
        return server.onSend()
      }
      return undefined
    },
  }
  return server
}
const ready = () => screen.findByRole('button', { name: 'Thanh toán thành công' })

afterEach(() => void vi.useRealTimers())

it('hiện số tiền và nội dung, ghi rõ là mô phỏng, không đòi đăng nhập', async () => {
  const { router } = renderRoute(URL, bank())
  await ready()
  expect(screen.getByRole('heading', { level: 1, name: 'Ngân hàng mô phỏng' })).toBeInTheDocument()
  expect(screen.getByText('Mô phỏng, không trừ tiền thật')).toBeInTheDocument()
  expect(screen.getByText(/500\.000/)).toBeInTheDocument()
  expect(screen.getByText('Dat ve XK7M2Q9P')).toBeInTheDocument()
  expect(screen.getByText('SIM-1')).toBeInTheDocument()
  expect(screen.getByRole('timer')).toHaveTextContent(/^08:[12]\d$/)
  expect(router.state.location.pathname).toBe(URL)
})

it.each([
  ['Thanh toán thành công', 'SUCCEEDED'],
  ['Thanh toán thất bại', 'FAILED'],
  ['Để giao dịch hết hạn', 'EXPIRED'],
])('%s gửi %s, xong thì hết nút và chỉ đường quay lại', async (label, result) => {
  const server = bank()
  const { user } = renderRoute(URL, server)
  await ready()
  await user.click(button(label))
  expect(await screen.findByText(NOTE)).toBeInTheDocument()
  expect(server.sent).toEqual([{ result, delaySeconds: 0, duplicateCallbacks: 0 }])
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('gửi được kết quả trễ và lặp', async () => {
  const server = bank()
  const { user } = renderRoute(URL, server)
  await ready()
  await user.click(screen.getByText('Tình huống khác'))
  await user.click(screen.getByRole('radio', { name: 'Sau 2 phút' }))
  await user.click(screen.getByRole('radio', { name: '2 lần' }))
  await user.click(button('Thanh toán thành công'))
  await screen.findByText(NOTE)
  expect(server.sent).toEqual([{ result: 'SUCCEEDED', delaySeconds: 120, duplicateCallbacks: 2 }])
})

it.each([
  ['PAYMENT_ALREADY_DECIDED', 'Giao dịch này đã có kết quả.'],
  ['PAYMENT_DEADLINE_PASSED', 'Giao dịch đã quá hạn.'],
])('gửi mà bị từ chối vì %s thì nói rõ, không còn nút', async (code, text) => {
  const server = bank()
  server.onSend = () => problem(409, code)
  const { user } = renderRoute(URL, server)
  await ready()
  await user.click(button('Thanh toán thất bại'))
  expect(await screen.findByText(text)).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('mở lại giao dịch đã xong', async () => {
  renderRoute(URL, bank({ status: 'SUCCEEDED' }))
  expect(await screen.findByText('Giao dịch này đã có kết quả.')).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('đang mở thì hết giờ', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'performance', 'setInterval', 'clearInterval'] })
  renderRoute(URL, bank({ remainingSeconds: 2 }))
  await ready()
  await act(async () => void (await vi.advanceTimersByTimeAsync(2_600)))
  expect(await screen.findByText('Giao dịch đã quá hạn.')).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('mã giao dịch lạ', async () => {
  const server = bank()
  server.onGet = () => problem(404, 'PAYMENT_NOT_FOUND')
  renderRoute(URL, server)
  expect(
    await screen.findByRole('heading', { name: 'Không tìm thấy giao dịch' }),
  ).toBeInTheDocument()
})

it('gửi lỗi mạng thì báo và gửi lại được', async () => {
  const server = bank()
  server.onSend = () => {
    throw new TypeError('Failed to fetch')
  }
  const { user } = renderRoute(URL, server)
  await ready()
  await user.click(button('Thanh toán thành công'))
  expect(await screen.findByRole('alert')).toHaveTextContent(/^Chưa gửi được kết quả\./)
  server.onSend = () => new Response(null, { status: 202 })
  await user.click(button('Thanh toán thành công'))
  await waitFor(() => expect(screen.getByText(NOTE)).toBeInTheDocument())
})
