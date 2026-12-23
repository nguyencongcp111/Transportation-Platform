import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { json, problemJson } from '@/areas/provider/catalog/testData'
import { LAYOUT_ID, layout, seatClasses } from '@/areas/provider/fleet/testData'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

const PATH = `/provider/seat-layouts/${LAYOUT_ID}`
const backend =
  (current = layout()) =>
  (url: string, init: RequestInit) => {
    if (url.endsWith(`/seat-layouts/${LAYOUT_ID}/seat-classes`) && init.method === 'PUT')
      return json(current)
    if (url.endsWith(`/seat-layouts/${LAYOUT_ID}`)) return json(current)
    if (url.endsWith('/providers/me/seat-classes')) return json(seatClasses)
    return undefined
  }

it('hiện 2 tầng và mã ghế', async () => {
  renderRoute(PATH, { signedInAs: 'provider', extra: backend() })
  expect(await screen.findByText('Tầng 1')).toBeInTheDocument()
  expect(screen.getByText('Tầng 2')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Ghế A01, Thường' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Ghế B02, VIP' })).toBeInTheDocument()
})

it('chọn 2 ghế đổi hạng gửi đúng assignments', async () => {
  const { user, fetchMock } = renderRoute(PATH, { signedInAs: 'provider', extra: backend() })
  await user.click(await screen.findByRole('button', { name: 'Ghế A01, Thường' }))
  await user.click(screen.getByRole('button', { name: 'Ghế A02, Thường' }))
  expect(screen.getByRole('button', { name: 'Ghế A01, Thường' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await user.selectOptions(screen.getByLabelText('Đổi sang hạng'), seatClasses[1].seatClassId)
  await user.click(screen.getByRole('button', { name: 'Áp dụng cho 2 ghế' }))
  await waitFor(() =>
    expect(callsTo(fetchMock, `/seat-layouts/${LAYOUT_ID}/seat-classes`)).toHaveLength(1),
  )
  const [, init] = callsTo(fetchMock, `/seat-layouts/${LAYOUT_ID}/seat-classes`)[0]
  expect(JSON.parse(String(init?.body))).toEqual({
    assignments: [
      { seatCode: 'A01', seatClassId: seatClasses[1].seatClassId },
      { seatCode: 'A02', seatClassId: seatClasses[1].seatClassId },
    ],
  })
})

it('sơ đồ đang dùng thì khoá chỉnh sửa', async () => {
  renderRoute(PATH, { signedInAs: 'provider', extra: backend(layout({ inUse: true })) })
  expect(
    await screen.findByText(
      'Sơ đồ đang dùng cho chuyến mở bán, không đổi được tên ghế và hạng ghế.',
    ),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Ghế A01, Thường' })).toBeDisabled()
  expect(screen.queryByLabelText('Đổi sang hạng')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Tên ghế')).not.toBeInTheDocument()
})

const RENAME = `/seat-layouts/${LAYOUT_ID}/seat-name`

function renderRenaming(answer?: () => Response) {
  let current = layout()
  return renderRoute(PATH, {
    signedInAs: 'provider',
    extra: (url, init) => {
      if (!url.endsWith(RENAME)) return backend(current)(url, init)
      if (answer) return answer()
      const { seatCode, newSeatCode } = JSON.parse(String(init.body))
      current = layout({
        seats: current.seats.map((s) =>
          s.seatCode === seatCode ? { ...s, seatCode: newSeatCode } : s,
        ),
      })
      return json(current)
    },
  })
}

it('chọn một ghế thì đổi được tên', async () => {
  const { user, fetchMock } = renderRenaming()
  await user.click(await screen.findByRole('button', { name: 'Ghế A01, Thường' }))
  const input = screen.getByLabelText('Tên ghế')
  expect(input).toHaveValue('A01')
  await user.clear(input)
  await user.type(input, ' VIP  01 ')
  await user.click(screen.getByRole('button', { name: 'Đổi tên' }))
  expect(await screen.findByRole('button', { name: 'Ghế VIP 01, Thường' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const [, init] = callsTo(fetchMock, RENAME)[0]
  expect(init?.method).toBe('PUT')
  expect(JSON.parse(String(init?.body))).toEqual({ seatCode: 'A01', newSeatCode: 'VIP 01' })
})

it('chọn nhiều ghế thì không có ô đổi tên', async () => {
  const { user } = renderRenaming()
  await user.click(await screen.findByRole('button', { name: 'Ghế A01, Thường' }))
  await user.click(screen.getByRole('button', { name: 'Ghế A02, Thường' }))
  expect(screen.queryByLabelText('Tên ghế')).not.toBeInTheDocument()
  expect(screen.getByLabelText('Đổi sang hạng')).toBeInTheDocument()
})

it('tên đã có trong sơ đồ thì báo lỗi, không gọi API', async () => {
  const { user, fetchMock } = renderRenaming()
  await user.click(await screen.findByRole('button', { name: 'Ghế A01, Thường' }))
  await user.clear(screen.getByLabelText('Tên ghế'))
  await user.type(screen.getByLabelText('Tên ghế'), 'a02{Enter}')
  expect(screen.getByText('Tên ghế này đã có trong sơ đồ.')).toBeInTheDocument()
  expect(callsTo(fetchMock, RENAME)).toHaveLength(0)
})

it('chuyến vừa mở bán thì server từ chối đổi tên và giữ nguyên chữ đã nhập', async () => {
  const { user } = renderRenaming(() => problemJson(409, 'SEAT_LAYOUT_IN_USE'))
  await user.click(await screen.findByRole('button', { name: 'Ghế A01, Thường' }))
  await user.type(screen.getByLabelText('Tên ghế'), 'X{Enter}')
  expect(await screen.findByText(/không đổi được tên ghế và hạng ghế/)).toBeInTheDocument()
  expect(screen.getByLabelText('Tên ghế')).toHaveValue('A01X')
})
