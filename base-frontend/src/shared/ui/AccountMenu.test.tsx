import { screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { Role } from '@/shared/auth'
import { problem, type FakeHandler } from '@/test/authServer'
import { renderRoute } from '@/test/render'

// The customer area has a second button in the bottom navigation, for phones.
const customerButton = async (nav = 'Điều hướng chính') =>
  within(await screen.findByRole('navigation', { name: nav })).getByRole('button', {
    name: 'Tài khoản',
  })

it.each(['Điều hướng chính', 'Điều hướng dưới'])(
  'chưa đăng nhập: %s mở popup có Đăng nhập và Đăng ký',
  async (nav) => {
    const { user } = renderRoute('/')
    const button = await customerButton(nav)
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('link', { name: 'Đăng nhập' })).not.toBeInTheDocument()

    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(await screen.findByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login')
    expect(screen.getByRole('link', { name: 'Đăng ký' })).toHaveAttribute('href', '/register')
    expect(screen.queryByRole('button', { name: 'Đăng xuất' })).not.toBeInTheDocument()
  },
)

const noDriverProfile: FakeHandler = (url) =>
  url.endsWith('/drivers/me') ? problem(404, 'DRIVER_PROFILE_NOT_FOUND') : undefined

it.each<[Role, string]>([
  ['provider', '/provider'],
  ['admin', '/admin'],
  ['driver', '/driver'],
  ['supporter', '/support'],
])('%s đã đăng nhập: popup có họ tên, email và đăng xuất', async (role, path) => {
  const { user, router } = renderRoute(path, { signedInAs: role, extra: noDriverProfile })
  await user.click(await screen.findByRole('button', { name: 'Tài khoản' }))

  const details = screen.getByRole('link', { name: /Chi tiết tài khoản/ })
  expect(details).toHaveAttribute('href', '/account')
  expect(details).toHaveTextContent('Nguyễn Văn An')
  expect(details).toHaveTextContent('an@mail.com')

  await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))
  expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/login')
})

it('khách hàng bấm vào tên thì sang chi tiết tài khoản và popup đóng lại', async () => {
  const { user, router } = renderRoute('/', { signedInAs: 'customer' })
  const button = await customerButton()
  await user.click(button)
  await user.click(await screen.findByRole('link', { name: /Chi tiết tài khoản/ }))
  expect(await screen.findByRole('heading', { name: 'Hồ sơ' })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/account')
  expect(button).toHaveAttribute('aria-expanded', 'false')
})

it('đóng khi bấm lại nút, bấm ra ngoài, nhấn Esc hoặc Tab ra khỏi popup', async () => {
  const { user } = renderRoute('/')
  const button = await customerButton()
  const expectClosed = () => expect(button).toHaveAttribute('aria-expanded', 'false')

  await user.click(button)
  await user.click(button)
  expectClosed()

  await user.click(button)
  await user.click(screen.getByRole('heading', { name: 'Bạn muốn đi đâu?' }))
  expectClosed()

  await user.click(button)
  await user.tab()
  expect(screen.getByRole('link', { name: 'Đăng nhập' })).toHaveFocus()
  await user.keyboard('{Escape}')
  expectClosed()
  expect(button).toHaveFocus()

  await user.click(button)
  await user.tab()
  await user.tab()
  expect(button).toHaveAttribute('aria-expanded', 'true')
  await user.tab()
  expectClosed()
})

it('đang khôi phục phiên thì chưa mời đăng nhập', async () => {
  let restore: (response: Response) => void = () => {}
  const { user } = renderRoute('/', {
    extra: (url) =>
      url.endsWith('/auth/refresh') ? new Promise((resolve) => (restore = resolve)) : undefined,
  })
  await user.click(await customerButton())
  expect(screen.queryByRole('link', { name: 'Đăng nhập' })).not.toBeInTheDocument()
  restore(problem(401, 'INVALID_REFRESH_TOKEN'))
  await waitFor(() => expect(screen.getByRole('link', { name: 'Đăng nhập' })).toBeInTheDocument())
})
