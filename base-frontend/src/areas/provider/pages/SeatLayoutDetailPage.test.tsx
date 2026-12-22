import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { json } from '@/areas/provider/catalog/testData'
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
    await screen.findByText('Sơ đồ đang dùng cho chuyến mở bán, không đổi được hạng ghế.'),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Ghế A01, Thường' })).toBeDisabled()
  expect(screen.queryByLabelText('Đổi sang hạng')).not.toBeInTheDocument()
})
