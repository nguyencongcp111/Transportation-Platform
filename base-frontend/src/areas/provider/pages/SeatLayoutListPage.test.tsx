import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { json } from '@/areas/provider/catalog/testData'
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
