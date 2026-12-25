import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { driverProfile, json, problemJson } from '@/areas/driver/onboarding/testData'
import { authResponse, callsTo, fakeUser } from '@/test/authServer'
import { renderRoute } from '@/test/render'

const profileIs = (body: unknown) => (url: string, init: RequestInit) => {
  if (url.endsWith('/drivers/me') && (init.method ?? 'GET') === 'GET') {
    return body === null ? problemJson(404, 'DRIVER_PROFILE_NOT_FOUND') : json(body)
  }
  return undefined
}

it('chưa có hồ sơ thì mời nộp hồ sơ', async () => {
  renderRoute('/driver', { signedInAs: 'driver', extra: profileIs(null) })
  expect(await screen.findByText('Bạn chưa nộp hồ sơ')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Nộp hồ sơ' })).toHaveAttribute('href', '/driver/profile')
})

it('đang chờ duyệt', async () => {
  renderRoute('/driver', { signedInAs: 'driver', extra: profileIs(driverProfile()) })
  expect(await screen.findByText('Hồ sơ đang chờ duyệt')).toBeInTheDocument()
  expect(screen.queryByRole('switch')).not.toBeInTheDocument()
})

it('bị từ chối hiện lý do và nút nộp lại', async () => {
  renderRoute('/driver', {
    signedInAs: 'driver',
    extra: profileIs(driverProfile({ status: 'REJECTED', rejectionReason: 'Ảnh giấy phép mờ' })),
  })
  expect(await screen.findByText('Ảnh giấy phép mờ')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Sửa và nộp lại' })).toHaveAttribute(
    'href',
    '/driver/profile',
  )
  expect(screen.queryByRole('switch')).not.toBeInTheDocument()
})

it('đã duyệt bật sẵn sàng gọi API với available=true', async () => {
  const { user, fetchMock } = renderRoute('/driver', {
    signedInAs: 'driver',
    extra: (url, init) => {
      if (url.endsWith('/drivers/me/availability')) {
        return json(driverProfile({ status: 'APPROVED', availability: 'AVAILABLE' }))
      }
      return profileIs(driverProfile({ status: 'APPROVED' }))(url, init)
    },
  })
  const toggle = await screen.findByRole('switch', { name: 'Sẵn sàng nhận cuốc' })
  expect(toggle).not.toBeChecked()
  await user.click(toggle)
  await waitFor(() => expect(toggle).toBeChecked())
  const [, init] = callsTo(fetchMock, '/drivers/me/availability')[0]
  expect(init?.method).toBe('PUT')
  expect(JSON.parse(String(init?.body))).toEqual({ available: true })
})

it('chưa duyệt không có công tắc sẵn sàng', async () => {
  renderRoute('/driver', { signedInAs: 'driver', extra: profileIs(driverProfile()) })
  await screen.findByText('Hồ sơ đang chờ duyệt')
  expect(screen.queryByRole('switch', { name: 'Sẵn sàng nhận cuốc' })).not.toBeInTheDocument()
})

it('đăng xuất rồi tài xế khác đăng nhập không thấy hồ sơ của người trước', async () => {
  let otherSignedIn = false
  const { user } = renderRoute('/driver', {
    signedInAs: 'driver',
    extra: (url, init) => {
      if (url.endsWith('/auth/login')) {
        otherSignedIn = true
        const other = fakeUser(['driver'], {
          id: '00000000-0000-0000-0000-000000000002',
          email: 'b@mail.com',
          fullName: 'Tài Xế B',
        })
        return json(authResponse(other, 'access-b'))
      }
      if (url.endsWith('/drivers/me') && (init.method ?? 'GET') === 'GET') {
        return otherSignedIn
          ? problemJson(404, 'DRIVER_PROFILE_NOT_FOUND')
          : json(driverProfile({ status: 'APPROVED' }))
      }
      return undefined
    },
  })
  expect(await screen.findByText('30A-123.45')).toBeInTheDocument()
  await user.click(await screen.findByRole('button', { name: 'Tài khoản' }))
  await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))
  await user.type(await screen.findByLabelText(/^Email/), 'b@mail.com')
  await user.type(screen.getByLabelText(/^Mật khẩu/), 'Secret123')
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
  expect(await screen.findByText('Bạn chưa nộp hồ sơ')).toBeInTheDocument()
  expect(screen.queryByText('30A-123.45')).not.toBeInTheDocument()
})
