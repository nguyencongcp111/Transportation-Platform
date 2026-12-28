import { onlineManager } from '@tanstack/react-query'
import { act, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { todayInVietnam } from '@/shared/lib/format'
import { problem } from '@/test/authServer'
import { renderRoute } from '@/test/render'
import { rememberSearch } from './lastSearch'
import { json, STOP_A, STOP_B } from './testData'

afterEach(() => {
  vi.useRealTimers()
  onlineManager.setOnline(true)
})

/** Fake suggestions: one stop per typed text, so the first option is the wanted one. */
const suggestions = (url: string) => {
  if (!url.includes('/stops/suggestions')) return undefined
  const query = new URL(url, 'http://localhost').searchParams.get('query') ?? ''
  return json(query.startsWith('ni') ? [STOP_B] : [STOP_A])
}

type Rendered = ReturnType<typeof renderRoute>

/** A travel date a week ahead of today in Vietnam, so the form never rejects it as past. */
function weekAhead() {
  const day = new Date(`${todayInVietnam()}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + 7)
  const [year, month, date] = day.toISOString().slice(0, 10).split('-')
  return {
    iso: `${year}-${month}-${date}`,
    name: `${Number(date)} tháng ${Number(month)} năm ${year}`,
    otherMonth: month !== todayInVietnam().slice(5, 7),
  }
}

async function pick({ user, fetchMock }: Rendered, label: string, typed: string, name: string) {
  await user.type(await screen.findByRole('combobox', { name: label }), typed)
  // Suggestions arrive after the 250 ms debounce. Wait until the request for the full typed text was
  // sent and its option rendered, so no earlier (shorter) query can still replace the list. In jsdom
  // the dropdown stays hidden (empty accessible names, clicks ignored): match by text and pick the
  // first (only) suggestion with the keyboard.
  await waitFor(
    () => {
      const sent = fetchMock.mock.calls.some(([input]) =>
        String(input).includes(`query=${encodeURIComponent(typed)}`),
      )
      const rendered = screen
        .getAllByRole('option', { hidden: true })
        .some((o) => o.textContent?.startsWith(name))
      if (!sent || !rendered) throw new Error(`suggestion ${name} for "${typed}" not ready`)
    },
    { timeout: 3000 },
  )
  await user.keyboard('{ArrowDown}{Enter}')
}

const prefilled = (origin = STOP_A, destination = STOP_B) =>
  `/?${new URLSearchParams({
    origin: origin.stopId,
    originName: origin.name,
    destination: destination.stopId,
    destinationName: destination.name,
    passengers: '2',
  })}`

it('chọn điểm đi từ gợi ý khi gõ', async () => {
  const rendered = renderRoute('/', { extra: suggestions })
  await pick(rendered, 'Điểm đi', 'my', STOP_A.name)
  expect(screen.getByRole('combobox', { name: 'Điểm đi' })).toHaveValue(STOP_A.name)
})

it('điểm đi và điểm đến phải khác nhau', async () => {
  const { user, router } = renderRoute(prefilled(STOP_A, STOP_A), { extra: suggestions })
  await user.click(await screen.findByRole('button', { name: 'Tìm chuyến' }))
  expect(await screen.findByText('Điểm đi và điểm đến phải khác nhau.')).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/')
})

it('điền sẵn điều kiện cũ và chuyển sang trang kết quả', async () => {
  const { user, router } = renderRoute(prefilled(), { extra: suggestions })
  expect(await screen.findByRole('combobox', { name: 'Điểm đến' })).toHaveValue(STOP_B.name)
  const travelDate = weekAhead()
  await user.click(screen.getByRole('button', { name: /^Ngày đi/ }))
  if (travelDate.otherMonth) await user.click(screen.getByRole('button', { name: 'Tháng sau' }))
  await user.click(screen.getByRole('button', { name: travelDate.name }))
  await user.click(screen.getByRole('button', { name: 'Tìm chuyến' }))
  // /search is a lazy route: the router commits the location once the page module has loaded.
  await waitFor(() => expect(router.state.location.pathname).toBe('/search'))
  const params = new URLSearchParams(router.state.location.search)
  expect(params.get('origin')).toBe(STOP_A.stopId)
  expect(params.get('destination')).toBe(STOP_B.stopId)
  expect(params.get('date')).toBe(travelDate.iso)
  expect(params.get('passengers')).toBe('2')
  expect(params.get('originName')).toBe(STOP_A.name)
})

it('bắt buộc chọn điểm đi và điểm đến', async () => {
  const { user } = renderRoute('/', { extra: suggestions })
  await user.click(await screen.findByRole('button', { name: 'Tìm chuyến' }))
  expect(await screen.findByText('Vui lòng chọn điểm đi.')).toBeInTheDocument()
  expect(screen.getByText('Vui lòng chọn điểm đến.')).toBeInTheDocument()
})

it('hai điểm cùng tên phân biệt bằng phường/xã', async () => {
  const centre = { name: 'Bến xe Trung tâm', province: 'Hà Nam' }
  const { user } = renderRoute('/', {
    extra: (url) =>
      url.includes('/stops/suggestions')
        ? json([
            { ...centre, stopId: STOP_A.stopId, ward: 'P. Phủ Lý' },
            { ...centre, stopId: STOP_B.stopId, ward: 'P. Đồng Văn' },
          ])
        : undefined,
  })
  await user.type(await screen.findByRole('combobox', { name: 'Điểm đi' }), 'trung')
  expect(await screen.findByText('P. Phủ Lý, Hà Nam')).toBeInTheDocument()
  expect(screen.getByText('P. Đồng Văn, Hà Nam')).toBeInTheDocument()
  await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
  expect(screen.getByRole('combobox', { name: 'Điểm đi' })).toHaveValue('Bến xe Trung tâm')
})

it('chưa gõ đủ 2 ký tự thì hướng dẫn, không báo không có điểm', async () => {
  const { user } = renderRoute('/', { extra: suggestions })
  // jsdom keeps both closed lists in the page: one hint for each stop field.
  const hints = () => screen.getAllByText('Gõ ít nhất 2 ký tự để tìm điểm.')
  await user.click(await screen.findByRole('combobox', { name: 'Điểm đi' }))
  expect(hints()).toHaveLength(2)
  await user.keyboard('m')
  await new Promise((resolve) => setTimeout(resolve, 300))
  expect(hints()).toHaveLength(2)
  expect(screen.queryByText('Không có điểm phù hợp')).not.toBeInTheDocument()
})

it('gõ xong mà chưa có trả lời thì báo đang tìm', async () => {
  const { user } = renderRoute('/', {
    extra: (url) => (url.includes('/stops/suggestions') ? new Promise(() => {}) : undefined),
  })
  await user.type(await screen.findByRole('combobox', { name: 'Điểm đi' }), 'my')
  // At once, before the 250 ms pause ends and the request goes out.
  expect(screen.getByText('Đang tìm…')).toBeInTheDocument()
  await new Promise((resolve) => setTimeout(resolve, 300))
  expect(screen.getByText('Đang tìm…')).toBeInTheDocument()
})

it('gợi ý lỗi thì nói là lỗi', async () => {
  const { user } = renderRoute('/', {
    extra: (url) =>
      url.includes('/stops/suggestions') ? problem(503, 'SERVICE_UNAVAILABLE') : undefined,
  })
  await user.type(await screen.findByRole('combobox', { name: 'Điểm đi' }), 'my')
  expect(await screen.findByText('Chưa tải được gợi ý, vui lòng gõ lại.')).toBeInTheDocument()
})

it('không có điểm nào khớp thì báo không có', async () => {
  const { user } = renderRoute('/', {
    extra: (url) => (url.includes('/stops/suggestions') ? json([]) : undefined),
  })
  await user.type(await screen.findByRole('combobox', { name: 'Điểm đi' }), 'zzz')
  expect(await screen.findByText('Không có điểm phù hợp')).toBeInTheDocument()
})

it('đã chọn điểm đi thì mở điểm đến thấy ngay gợi ý', async () => {
  const rendered = renderRoute('/', {
    extra: (url) =>
      url.includes('/stops/suggestions')
        ? json(url.includes('originStopId') ? [STOP_B] : [STOP_A])
        : undefined,
  })
  await pick(rendered, 'Điểm đi', 'my', STOP_A.name)
  await rendered.user.click(screen.getByRole('combobox', { name: 'Điểm đến' }))
  expect(await screen.findByText('P. Lê Chân, Hải Phòng')).toBeInTheDocument()
})

it('quay về trang chủ thì điền lại lần tìm vừa rồi', async () => {
  rememberSearch(prefilled().slice(1).replace('passengers=2', 'passengers=3'))
  renderRoute('/')
  expect(await screen.findByRole('combobox', { name: 'Điểm đi' })).toHaveValue(STOP_A.name)
  expect(screen.getByRole('combobox', { name: 'Điểm đến' })).toHaveValue(STOP_B.name)
  expect(screen.getByRole('status')).toHaveTextContent(/^3$/)
})

it('URL có điều kiện thì ưu tiên URL hơn lần tìm cũ', async () => {
  rememberSearch(prefilled(STOP_B, STOP_A).slice(1))
  renderRoute(prefilled())
  expect(await screen.findByRole('combobox', { name: 'Điểm đi' })).toHaveValue(STOP_A.name)
})

it.each([
  ['9', '5'],
  ['0', '1'],
  ['abc', '1'],
])('số khách %s trong link thành %s', async (given, shown) => {
  renderRoute(prefilled().replace('passengers=2', `passengers=${given}`))
  expect(await screen.findByRole('status')).toHaveTextContent(new RegExp(`^${shown}$`))
})

it('không chọn được ngày đã qua', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-16T03:00:00Z') })
  const { user } = renderRoute('/')
  await user.click(await screen.findByRole('button', { name: 'Ngày đi 16/12/2026' }))
  expect(screen.getByRole('button', { name: '15 tháng 12 năm 2026' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: '18 tháng 12 năm 2026' }))
  expect(screen.getByRole('button', { name: 'Ngày đi 18/12/2026' })).toHaveFocus()
})

it('mất mạng thì gợi ý nói là chưa tải được, không báo không có điểm', async () => {
  const { user } = renderRoute('/', { extra: suggestions })
  const from = await screen.findByRole('combobox', { name: 'Điểm đi' })
  act(() => onlineManager.setOnline(false))
  await user.type(from, 'my')
  expect(await screen.findByText('Chưa tải được gợi ý, vui lòng gõ lại.')).toBeInTheDocument()
  expect(screen.queryByText('Không có điểm phù hợp')).not.toBeInTheDocument()
})
