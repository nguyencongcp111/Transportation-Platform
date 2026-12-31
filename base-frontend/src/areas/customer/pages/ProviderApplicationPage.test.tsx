import { screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  json,
  problemJson,
  providerApplication,
} from '@/areas/customer/providerApplication/testData'
import { authResponse, callsTo, fakeUser } from '@/test/authServer'
import { renderRoute } from '@/test/render'

type Handler = (url: string, init: RequestInit) => Response | undefined

const backend =
  (application: unknown, onPut?: Handler): Handler =>
  (url, init) => {
    if (url.endsWith('/providers/me/application')) {
      if ((init.method ?? 'GET') === 'PUT') return onPut?.(url, init)
      return application === null
        ? problemJson(404, 'PROVIDER_APPLICATION_NOT_FOUND')
        : json(application)
    }
    return undefined
  }

async function fill(
  user: ReturnType<typeof renderRoute>['user'],
  values: { taxCode?: string; phone?: string } = {},
) {
  await user.type(await screen.findByLabelText(/Tên nhà xe/), 'Nhà xe Hoàng Long')
  await user.type(screen.getByLabelText(/Mã số thuế/), values.taxCode ?? '0101234567')
  await user.type(screen.getByLabelText(/Địa chỉ/), 'Số 1 Giải Phóng, Hà Nội')
  await user.type(screen.getByLabelText(/Số điện thoại liên hệ/), values.phone ?? '0912345678')
  await user.type(screen.getByLabelText(/Email liên hệ/), 'lienhe@hoanglong.vn')
}

const puts = (fetchMock: ReturnType<typeof renderRoute>['fetchMock']) =>
  callsTo(fetchMock, '/providers/me/application').filter(([, init]) => init?.method === 'PUT')

it('chưa có hồ sơ thì hiện form trống, gửi đúng body rồi hiện Chờ duyệt', async () => {
  const { user, fetchMock } = renderRoute('/provider-application', {
    signedInAs: 'customer',
    extra: backend(null, () => json(providerApplication(), 201)),
  })
  await fill(user)
  await user.click(screen.getByRole('button', { name: 'Gửi hồ sơ' }))
  expect(await screen.findByText('Chờ duyệt')).toBeInTheDocument()
  expect(JSON.parse(String(puts(fetchMock)[0]?.[1]?.body))).toEqual({
    name: 'Nhà xe Hoàng Long',
    taxCode: '0101234567',
    address: 'Số 1 Giải Phóng, Hà Nội',
    phone: '0912345678',
    email: 'lienhe@hoanglong.vn',
  })
})

it('mã số thuế và số điện thoại sai không gọi API', async () => {
  const { user, fetchMock } = renderRoute('/provider-application', {
    signedInAs: 'customer',
    extra: backend(null),
  })
  await fill(user, { taxCode: '123', phone: 'abc' })
  await user.click(screen.getByRole('button', { name: 'Gửi hồ sơ' }))
  expect(
    await screen.findByText('Mã số thuế gồm 10 chữ số, hoặc 10 chữ số, dấu gạch và 3 chữ số.'),
  ).toBeInTheDocument()
  expect(screen.getByText('Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.')).toBeInTheDocument()
  expect(puts(fetchMock)).toHaveLength(0)
})

it('hồ sơ bị từ chối hiện lý do và cho gửi lại', async () => {
  const { user, fetchMock } = renderRoute('/provider-application', {
    signedInAs: 'customer',
    extra: backend(
      providerApplication({ status: 'REJECTED', rejectionReason: 'Thiếu giấy phép' }),
      () => json(providerApplication({ version: 2 })),
    ),
  })
  expect(await screen.findByText('Hồ sơ bị từ chối: Thiếu giấy phép')).toBeInTheDocument()
  expect(screen.getByLabelText(/Tên nhà xe/)).toHaveValue('Nhà xe Hoàng Long')
  await user.click(screen.getByRole('button', { name: 'Gửi lại hồ sơ' }))
  expect(await screen.findByText('Chờ duyệt')).toBeInTheDocument()
  expect(puts(fetchMock)).toHaveLength(1)
})

it('mã số thuế trùng hiện lỗi dưới ô mã số thuế', async () => {
  const { user } = renderRoute('/provider-application', {
    signedInAs: 'customer',
    extra: backend(null, () => problemJson(409, 'TAX_CODE_ALREADY_REGISTERED')),
  })
  await fill(user)
  await user.click(screen.getByRole('button', { name: 'Gửi hồ sơ' }))
  expect(await screen.findByText('Mã số thuế này đã được đăng ký.')).toBeInTheDocument()
  expect(screen.getByLabelText(/Mã số thuế/)).toHaveAttribute('aria-invalid', 'true')
})

it('hồ sơ đã duyệt: làm mới phiên rồi vào khu vực Nhà xe', async () => {
  let refreshes = 0
  const approvedApp = backend(providerApplication({ status: 'APPROVED' }))
  const { user, fetchMock, router } = renderRoute('/provider-application', {
    signedInAs: 'customer',
    extra: (url, init) => {
      if (url.endsWith('/auth/refresh')) {
        refreshes += 1
        // The first refresh restores the session; identity adds the role after approval.
        const roles =
          refreshes === 1 ? ['customer' as const] : ['customer' as const, 'provider' as const]
        return json(authResponse(fakeUser(roles)))
      }
      return approvedApp(url, init)
    },
  })
  expect(await screen.findByText('Nhà xe đã được duyệt.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Vào khu vực Nhà xe' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/provider'))
  expect(callsTo(fetchMock, '/auth/refresh')).toHaveLength(2)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

it('nút vào khu vực Nhà xe làm mới phiên qua khoá dùng chung (không gọi refresh trực tiếp)', async () => {
  const request = vi.fn((_name: string, callback: () => Promise<unknown>) => callback())
  vi.stubGlobal('navigator', { ...navigator, locks: { request } })
  const { user, router } = renderRoute('/provider-application', {
    signedInAs: 'customer',
    extra: backend(providerApplication({ status: 'APPROVED' })),
  })
  await screen.findByText('Nhà xe đã được duyệt.')
  const locksBefore = request.mock.calls.length
  await user.click(screen.getByRole('button', { name: 'Vào khu vực Nhà xe' }))
  // Refresh tokens rotate: a refresh outside the shared lock can race another tab and revoke every session.
  await waitFor(() => expect(request.mock.calls.length).toBe(locksBefore + 1))
  expect(request).toHaveBeenLastCalledWith('tp-auth-refresh', expect.any(Function))
  expect(router.state.location.pathname).not.toBe('/provider-application')
})

it('chưa đăng nhập thì mời đăng nhập', async () => {
  renderRoute('/provider-application')
  expect(await screen.findByRole('link', { name: 'Đăng nhập' })).toHaveAttribute(
    'href',
    '/login?redirectTo=%2Fprovider-application',
  )
})

it('hồ sơ mới có câu giải thích, hồ sơ đã gửi thì không', async () => {
  const intro = 'Gửi hồ sơ nhà xe để được duyệt trước khi bán vé.'
  const { unmount } = renderRoute('/provider-application', {
    signedInAs: 'customer',
    extra: backend(null),
  })
  expect(await screen.findByText(intro)).toBeInTheDocument()
  unmount()
  renderRoute('/provider-application', {
    signedInAs: 'customer',
    extra: backend(providerApplication()),
  })
  expect(await screen.findByText('Chờ duyệt')).toBeInTheDocument()
  expect(screen.queryByText(intro)).not.toBeInTheDocument()
})

it('hồ sơ tải lỗi thì vẫn có tên trang', async () => {
  renderRoute('/provider-application', {
    signedInAs: 'customer',
    extra: (url) =>
      url.endsWith('/providers/me/application') ? problemJson(400, 'BAD_REQUEST') : undefined,
  })
  expect(await screen.findByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1, name: 'Đăng ký nhà xe' })).toBeInTheDocument()
})
