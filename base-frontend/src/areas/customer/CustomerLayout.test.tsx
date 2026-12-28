import { act, screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderRoute } from '@/test/render'

const layout = () => screen.getByRole('main').closest('[data-layout="customer"]')

it('vào khu khách hàng thì bật màu riêng, rời đi thì tắt', async () => {
  const { router } = renderRoute('/', { signedInAs: 'provider' })
  await screen.findByRole('heading', { level: 1 })
  expect(document.documentElement).toHaveAttribute('data-area', 'customer')
  await act(() => router.navigate('/provider'))
  await waitFor(() => expect(document.documentElement).not.toHaveAttribute('data-area'))
})

it.each([
  ['/', null, null],
  ['/search', 'hidden', null],
  ['/trips/t1', 'hidden', 'hidden'],
])('điện thoại ở %s: đầu trang %s, thanh dưới %s', async (path, header, nav) => {
  renderRoute(path)
  await screen.findByRole('main')
  expect(layout()?.getAttribute('data-phone-header')).toBe(header)
  expect(layout()?.getAttribute('data-phone-nav')).toBe(nav)
})
