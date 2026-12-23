import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { json, problemJson } from '@/areas/provider/catalog/testData'
import {
  LAYOUT_ID,
  layout,
  layoutSummary,
  seatClasses,
  templates,
} from '@/areas/provider/fleet/testData'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

const backend = (url: string, init: RequestInit) => {
  if (url.endsWith('/providers/me/seat-layouts') && init.method === 'POST')
    return json(layout(), 201)
  if (url.endsWith('/providers/me/seat-layouts')) return json([layoutSummary])
  if (url.endsWith(`/providers/me/seat-layouts/${LAYOUT_ID}`)) return json(layout())
  if (url.endsWith('/providers/me/seat-layout-templates')) return json(templates)
  if (url.endsWith('/providers/me/seat-classes')) return json(seatClasses)
  return undefined
}

it('tạo sơ đồ giường nằm 2 tầng gửi deckSeatClassIds cho tầng 2', async () => {
  const { user, fetchMock, router } = renderRoute('/provider/seat-layouts', {
    signedInAs: 'provider',
    extra: backend,
  })
  expect(await screen.findByText('Giường nằm mini')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Thêm sơ đồ' }))
  await screen.findByRole('option', { name: /Giường nằm 2 tầng/ })
  await user.selectOptions(screen.getByLabelText('Mẫu sơ đồ'), 'SLEEPER_36')
  await user.type(screen.getByLabelText('Tên sơ đồ'), 'Giường nằm 36')
  await user.selectOptions(screen.getByLabelText('Hạng ghế mặc định'), seatClasses[0].seatClassId)
  await user.selectOptions(screen.getByLabelText('Hạng ghế tầng 2'), seatClasses[1].seatClassId)
  await user.click(screen.getByRole('button', { name: 'Tạo sơ đồ' }))
  await waitFor(() =>
    expect(router.state.location.pathname).toBe(`/provider/seat-layouts/${LAYOUT_ID}`),
  )
  const post = callsTo(fetchMock, '/providers/me/seat-layouts').find(
    ([, init]) => init?.method === 'POST',
  )
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({
    name: 'Giường nằm 36',
    templateCode: 'SLEEPER_36',
    defaultSeatClassId: seatClasses[0].seatClassId,
    deckSeatClassIds: { '2': seatClasses[1].seatClassId },
  })
})

it('danh sách hiện kích thước', async () => {
  const oneDeck = { ...layoutSummary, layoutId: 'x', name: 'Xe 32', decks: 1, rows: 8, cols: 4 }
  renderRoute('/provider/seat-layouts', {
    signedInAs: 'provider',
    extra: (url, init) =>
      url.endsWith('/providers/me/seat-layouts')
        ? json([{ ...layoutSummary, rows: 6, cols: 3 }, oneDeck])
        : backend(url, init),
  })
  expect(await screen.findByText('2 tầng · 6 hàng × 3 cột')).toBeInTheDocument()
  expect(screen.getByText('8 hàng × 4 cột')).toBeInTheDocument()
})

it('danh sách trống báo Không có sơ đồ ghế', async () => {
  renderRoute('/provider/seat-layouts', {
    signedInAs: 'provider',
    extra: (url, init) =>
      url.endsWith('/providers/me/seat-layouts') ? json([]) : backend(url, init),
  })
  expect(await screen.findByText('Không có sơ đồ ghế')).toBeInTheDocument()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
})

async function openCustom(answer?: () => Response) {
  const view = renderRoute('/provider/seat-layouts', {
    signedInAs: 'provider',
    extra: (url, init) =>
      url.endsWith('/providers/me/seat-layouts/custom')
        ? (answer?.() ?? json(layout(), 201))
        : backend(url, init),
  })
  const { user } = view
  await user.click(await screen.findByRole('button', { name: 'Thêm sơ đồ' }))
  await user.click(await screen.findByRole('tab', { name: 'Tự tạo sơ đồ' }))
  await user.type(screen.getByLabelText('Tên sơ đồ'), 'Xe thử')
  await screen.findByRole('option', { name: 'Thường' })
  await user.selectOptions(screen.getByLabelText('Hạng ghế mặc định'), seatClasses[0].seatClassId)
  const fill = async (label: string, value: string) => {
    await user.clear(screen.getByLabelText(label))
    await user.type(screen.getByLabelText(label), value)
  }
  const posts = () => callsTo(view.fetchMock, '/providers/me/seat-layouts/custom')
  return { ...view, fill, posts }
}

it('tự tạo sơ đồ: đổi số ghế, bỏ ghế, đổi tên rồi gửi đúng body', async () => {
  const { user, fill, posts, router } = await openCustom()
  await fill('Số hàng', '2')
  await fill('Số cột', '2')
  await fill('Số ghế', '4')
  await user.click(screen.getByRole('button', { name: 'Ghế A04' }))
  await user.click(screen.getByRole('button', { name: 'Bỏ ghế này' }))
  await user.click(screen.getByRole('button', { name: 'Ghế A01' }))
  await fill('Tên ghế', 'VIP 01')
  await user.click(screen.getByRole('button', { name: 'Đổi tên' }))
  expect(screen.getByRole('button', { name: 'Ghế VIP 01' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(screen.getByRole('button', { name: 'Tạo sơ đồ' }))
  await waitFor(() =>
    expect(router.state.location.pathname).toBe(`/provider/seat-layouts/${LAYOUT_ID}`),
  )
  expect(JSON.parse(String(posts()[0][1]?.body))).toEqual({
    name: 'Xe thử',
    rows: 2,
    cols: 2,
    seatCount: 3,
    defaultSeatClassId: seatClasses[0].seatClassId,
    seats: [
      { seatCode: 'VIP 01', row: 1, col: 1 },
      { seatCode: 'A02', row: 1, col: 2 },
      { seatCode: 'A03', row: 2, col: 1 },
    ],
  })
})

it('gõ lại số ghế không làm mất ô trống và tên đã đặt', async () => {
  const { user, fill } = await openCustom()
  await user.click(screen.getByRole('button', { name: 'Ghế A04' }))
  await user.click(screen.getByRole('button', { name: 'Bỏ ghế này' }))
  await user.click(screen.getByRole('button', { name: 'Ghế A10' }))
  await fill('Tên ghế', 'vip{Enter}')
  await fill('Số ghế', '31')
  expect(screen.getByRole('button', { name: 'Ghế vip' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Thêm ghế hàng 1 cột 4' })).toBeInTheDocument()
})

it('bớt và thêm ghế theo hàng, giữ dữ liệu khi đổi tab', async () => {
  const { user } = await openCustom()
  await user.click(screen.getByRole('button', { name: 'Bớt ghế ở hàng 1' }))
  expect(screen.getByLabelText('Số ghế')).toHaveValue('31')
  await user.click(screen.getByRole('tab', { name: 'Từ mẫu có sẵn' }))
  await user.click(screen.getByRole('tab', { name: 'Tự tạo sơ đồ' }))
  expect(screen.getByLabelText('Số ghế')).toHaveValue('31')
  await user.click(screen.getByRole('button', { name: 'Thêm ghế ở cột 4' }))
  expect(screen.getByLabelText('Số ghế')).toHaveValue('32')
  expect(screen.getByText('Tối đa 32 ghế (8 hàng × 4 cột).')).toBeInTheDocument()
})

it('số ghế vượt quá tối đa thì hiện lỗi và không gọi API', async () => {
  const { user, fill, posts } = await openCustom()
  await fill('Số ghế', '35')
  expect(
    screen.getByText(
      '35 ghế vượt quá tối đa 32 ghế (8 hàng × 4 cột). Giảm số ghế hoặc thêm hàng, cột.',
    ),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tạo sơ đồ' })).toBeDisabled()
  await user.type(screen.getByLabelText('Tên sơ đồ'), '{Enter}')
  expect(posts()).toHaveLength(0)
})

it('SEAT_COUNT_EXCEEDS_GRID từ server hiện tiếng Việt', async () => {
  const { user } = await openCustom(() => problemJson(400, 'SEAT_COUNT_EXCEEDS_GRID'))
  await user.click(screen.getByRole('button', { name: 'Tạo sơ đồ' }))
  expect(await screen.findByText('Số ghế vượt quá số hàng × số cột.')).toBeInTheDocument()
  expect(screen.getByLabelText('Tên sơ đồ')).toHaveValue('Xe thử')
})
