import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { driverProfile, json, problemJson, vehicleTypes } from '@/areas/driver/onboarding/testData'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

type Handler = (url: string, init: RequestInit) => Response | undefined

const backend =
  (profile: unknown, onPut?: Handler): Handler =>
  (url, init) => {
    if (url.endsWith('/taxi/vehicle-types')) return json(vehicleTypes)
    if (url.endsWith('/drivers/me')) {
      if ((init.method ?? 'GET') === 'PUT') return onPut?.(url, init)
      return profile === null ? problemJson(404, 'DRIVER_PROFILE_NOT_FOUND') : json(profile)
    }
    return undefined
  }

async function fill(user: ReturnType<typeof renderRoute>['user'], phone = '0901234567') {
  const phoneInput = await screen.findByLabelText(/Số điện thoại/)
  await user.clear(phoneInput)
  await user.type(phoneInput, phone)
  await user.type(screen.getByLabelText(/Số giấy phép lái xe/), 'GPLX-0001')
  await user.type(screen.getByLabelText(/Biển số xe/), '30a-123.45')
  await user.type(screen.getByLabelText(/Hãng và mẫu xe/), 'Toyota Vios')
  await user.type(screen.getByLabelText(/Màu xe/), 'Trắng')
  await user.selectOptions(screen.getByLabelText(/Loại xe/), 'TAXI_4')
}

it('nộp hồ sơ hợp lệ gửi đúng body rồi về /driver', async () => {
  const { user, fetchMock, router } = renderRoute('/driver/profile', {
    signedInAs: 'driver',
    extra: backend(null, () => json(driverProfile(), 201)),
  })
  await fill(user)
  await user.click(screen.getByRole('button', { name: 'Nộp hồ sơ' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/driver'))
  const put = callsTo(fetchMock, '/drivers/me').find(([, init]) => init?.method === 'PUT')
  expect(JSON.parse(String(put?.[1]?.body))).toEqual({
    fullName: 'Nguyễn Văn An',
    phone: '0901234567',
    licenseNumber: 'GPLX-0001',
    vehicle: {
      plateNumber: '30a-123.45',
      makeModel: 'Toyota Vios',
      color: 'Trắng',
      vehicleTypeCode: 'TAXI_4',
    },
  })
})

it('biển số trùng hiện lỗi dưới ô biển số', async () => {
  const { user } = renderRoute('/driver/profile', {
    signedInAs: 'driver',
    extra: backend(null, () => problemJson(409, 'PLATE_ALREADY_REGISTERED')),
  })
  await fill(user)
  await user.click(screen.getByRole('button', { name: 'Nộp hồ sơ' }))
  expect(await screen.findByText('Biển số này đã được đăng ký.')).toBeInTheDocument()
  expect(screen.getByLabelText(/Biển số xe/)).toHaveAttribute('aria-invalid', 'true')
})

it('số điện thoại sai không gọi API', async () => {
  const { user, fetchMock } = renderRoute('/driver/profile', {
    signedInAs: 'driver',
    extra: backend(null),
  })
  await fill(user, '12345')
  await user.click(screen.getByRole('button', { name: 'Nộp hồ sơ' }))
  expect(
    await screen.findByText('Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.'),
  ).toBeInTheDocument()
  expect(
    callsTo(fetchMock, '/drivers/me').filter(([, init]) => init?.method === 'PUT'),
  ).toHaveLength(0)
})

it('hồ sơ đã duyệt chỉ đọc', async () => {
  renderRoute('/driver/profile', {
    signedInAs: 'driver',
    extra: backend(driverProfile({ status: 'APPROVED' })),
  })
  expect(await screen.findByLabelText(/Biển số xe/)).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Nộp hồ sơ' })).not.toBeInTheDocument()
  expect(screen.getByText('Hồ sơ đã được duyệt, không sửa được.')).toBeInTheDocument()
})
