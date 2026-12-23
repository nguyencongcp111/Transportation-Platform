import { cleanup, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderRoute } from '@/test/render'

const menu = async () => within(await screen.findByRole('navigation', { name: 'Điều hướng' }))

it('thu gọn sidebar vẫn đọc được tên mục và nhớ lựa chọn', async () => {
  const { user } = renderRoute('/provider', { signedInAs: 'provider' })
  await user.click(await screen.findByRole('button', { name: 'Thu gọn thanh bên' }))
  expect(screen.getByRole('button', { name: 'Mở rộng thanh bên' })).toBeInTheDocument()
  expect((await menu()).getByRole('link', { name: 'Chuyến xe' })).toBeInTheDocument()
  expect(localStorage.getItem('tp.sidebar.collapsed')).toBe('true')

  cleanup()
  renderRoute('/admin', { signedInAs: 'admin' })
  expect(await screen.findByRole('button', { name: 'Mở rộng thanh bên' })).toBeInTheDocument()
})

it('đánh dấu mục đang mở', async () => {
  renderRoute('/provider/trips/new', { signedInAs: 'provider' })
  const links = await menu()
  expect(links.getByRole('link', { name: 'Chuyến xe' })).toHaveAttribute('aria-current', 'page')
  expect(links.getByRole('link', { name: 'Tổng quan' })).not.toHaveAttribute('aria-current')
})
