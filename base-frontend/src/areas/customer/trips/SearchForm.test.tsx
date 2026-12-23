import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { todayInVietnam } from '@/shared/lib/format'
import { renderRoute } from '@/test/render'
import { json, STOP_A, STOP_B } from './testData'

/** Fake suggestions: one stop per typed text, so the first option is the wanted one. */
const suggestions = (url: string) => {
  if (!url.includes('/stops/suggestions')) return undefined
  const query = new URL(url, 'http://localhost').searchParams.get('query') ?? ''
  return json(query.startsWith('ni') ? [STOP_B] : [STOP_A])
}

type Rendered = ReturnType<typeof renderRoute>

/** A travel date a week ahead of today in Vietnam, so the form never rejects it as past. */
function weekAhead(): string {
  const day = new Date(`${todayInVietnam()}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + 7)
  return day.toISOString().slice(0, 10)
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
  const date = screen.getByLabelText(/Ngày đi/)
  // jsdom does not support typing into <input type="date">; set the value like a date picker would.
  const travelDate = weekAhead()
  fireEvent.change(date, { target: { value: travelDate } })
  await user.click(screen.getByRole('button', { name: 'Tìm chuyến' }))
  // /search is a lazy route: the router commits the location once the page module has loaded.
  await waitFor(() => expect(router.state.location.pathname).toBe('/search'))
  const params = new URLSearchParams(router.state.location.search)
  expect(params.get('origin')).toBe(STOP_A.stopId)
  expect(params.get('destination')).toBe(STOP_B.stopId)
  expect(params.get('date')).toBe(travelDate)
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
