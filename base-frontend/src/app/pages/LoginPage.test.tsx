import { screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { authResponse, fakeUser } from '@/test/authServer'
import { renderRoute } from '@/test/render'

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })

it('đăng nhập bằng email và mật khẩu rồi về redirectTo', async () => {
  const { user, router } = renderRoute('/login?redirectTo=%2Fprovider', {
    extra: (url) =>
      url.endsWith('/auth/login')
        ? ok(authResponse(fakeUser(['customer', 'provider'])))
        : undefined,
  })
  await user.type(await screen.findByLabelText(/Email/), 'an@mail.com')
  await user.type(screen.getByLabelText(/Mật khẩu/), 'Secret123')
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
  await screen.findByRole('heading', { name: 'Tổng quan' })
  expect(router.state.location.pathname).toBe('/provider')
})
