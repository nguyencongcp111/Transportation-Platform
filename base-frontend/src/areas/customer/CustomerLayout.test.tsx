import { act, screen, waitFor, within } from '@testing-library/react'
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
  ['/bookings', null, null],
  ['/bookings/b1', 'hidden', 'hidden'],
  ['/bookings/b1/ticket', 'hidden', 'hidden'],
])('điện thoại ở %s: đầu trang %s, thanh dưới %s', async (path, header, nav) => {
  renderRoute(path, { signedInAs: 'customer' })
  await screen.findByRole('main')
  expect(layout()?.getAttribute('data-phone-header')).toBe(header)
  expect(layout()?.getAttribute('data-phone-nav')).toBe(nav)
})

it.each([
  ['/', 'Trang chủ'],
  ['/bookings', 'Vé của tôi'],
  ['/bookings?tab=ended', 'Vé của tôi'],
  ['/bookings/b1/ticket', 'Vé của tôi'],
  // Paying is still part of the search that started on the home page.
  ['/bookings/b1', 'Trang chủ'],
])('Vé của tôi nằm trên cả hai thanh điều hướng; ở %s mục %s sáng', async (path, active) => {
  renderRoute(path, { signedInAs: 'customer' })
  await screen.findByRole('main')
  for (const name of ['Điều hướng chính', 'Điều hướng dưới']) {
    const nav = within(screen.getByRole('navigation', { name, hidden: true }))
    const links = nav
      .getAllByRole('link', { hidden: true })
      // The closed account menu has a link of its own.
      .filter((link) => link.getAttribute('href') !== '/account')
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Trang chủ', '/'],
      ['Vé của tôi', '/bookings'],
    ])
    expect(
      links.filter((link) => link.hasAttribute('data-active')).map((l) => l.textContent),
    ).toEqual([active])
  }
})
