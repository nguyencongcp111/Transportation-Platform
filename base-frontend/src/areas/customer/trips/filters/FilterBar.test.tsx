import { screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { asPhone } from '@/test/viewport'
import { facetsOf, PROVIDER_ID, trip } from '@/areas/customer/trips/testData'
import { DEFAULT_FILTERS, type TripFilterValues } from '@/areas/customer/trips/tripFilters'
import { FilterBar } from './FilterBar'

function setup(initial: Partial<TripFilterValues> = {}, props = { total: 2, loading: false }) {
  const onChange = vi.fn()
  const onClear = vi.fn()
  function Harness() {
    const [values, setValues] = useState<TripFilterValues>({ ...DEFAULT_FILTERS, ...initial })
    return (
      <FilterBar
        {...props}
        values={values}
        facets={facetsOf([trip(), trip()])}
        onChange={(changes) => {
          onChange(changes)
          setValues((current) => ({ ...current, ...changes }))
        }}
        onClear={onClear}
      />
    )
  }
  return { onChange, onClear, ...renderWithProviders(<Harness />) }
}
const button = (name: string | RegExp) => screen.getByRole('button', { name })

it('chọn loại xe thì viên đóng và ghi giá trị', async () => {
  const { user, onChange } = setup()
  await user.click(button('Loại xe'))
  expect(button('Loại xe')).toHaveAttribute('aria-expanded', 'true')
  expect(button('Mọi loại xe')).toHaveAttribute('aria-pressed', 'true')
  await user.click(button('Limousine'))
  expect(onChange).toHaveBeenCalledWith({ category: 'LIMOUSINE' })
  const pill = button('Loại xe: Limousine')
  expect(pill).toHaveAttribute('aria-expanded', 'false')
  expect(pill).toHaveTextContent(/^Limousine$/)
  expect(pill).toHaveFocus()
})

it('chọn lại đúng lựa chọn đang có thì chỉ đóng viên', async () => {
  const { user, onChange } = setup()
  await user.click(button('Sắp xếp: Giờ đi sớm nhất'))
  await user.click(button('Giờ đi sớm nhất'))
  expect(button('Sắp xếp: Giờ đi sớm nhất')).toHaveAttribute('aria-expanded', 'false')
  expect(onChange).not.toHaveBeenCalled()
})

it('tick nhà xe thì viên vẫn mở', async () => {
  const { user, onChange } = setup()
  await user.click(button('Nhà xe'))
  await user.click(screen.getByRole('checkbox', { name: 'Nhà xe Demo Bắc Nam (2)' }))
  expect(onChange).toHaveBeenCalledWith({ providers: [PROVIDER_ID] })
  expect(button('Nhà xe (1)')).toHaveAttribute('aria-expanded', 'true')
})

it('Enter trong ô giá áp dụng và đóng viên', async () => {
  const { user, onChange } = setup()
  await user.click(button('Giá'))
  await user.type(screen.getByRole('textbox', { name: 'Giá đến' }), '300000{Enter}')
  expect(onChange).toHaveBeenCalledWith({ priceMin: null, priceMax: 300000 })
  expect(button(/^Giá: Đến 300\.000/)).toHaveAttribute('aria-expanded', 'false')
})

it('giá sai thì viên ở lại với câu lỗi', async () => {
  const { user, onChange } = setup({ priceMax: 100000 })
  await user.click(button(/^Giá: Đến 100\.000/))
  await user.type(screen.getByRole('textbox', { name: 'Giá từ' }), '200000{Enter}')
  expect(screen.getByText('Giá từ không được lớn hơn giá đến.')).toBeInTheDocument()
  expect(button(/^Giá: Đến 100\.000/)).toHaveAttribute('aria-expanded', 'true')
  expect(onChange).not.toHaveBeenCalled()
})

it('có lọc mới hiện Xoá bộ lọc; sắp xếp không tính', async () => {
  const { user, onClear } = setup({ sort: 'PRICE_ASC' })
  expect(screen.queryByRole('button', { name: 'Xoá bộ lọc' })).not.toBeInTheDocument()
  await user.click(button('Giờ đi'))
  await user.click(button('Buổi sáng (06:00–12:00)'))
  expect(button('Giờ đi: Buổi sáng')).toBeInTheDocument()
  await user.click(button('Xoá bộ lọc'))
  expect(onClear).toHaveBeenCalledOnce()
})

it('điện thoại: hai viên, ngăn kéo ghi số chuyến', async () => {
  asPhone()
  const { user, onChange } = setup({ category: 'LIMOUSINE', time: 'morning' })
  expect(button('Sắp xếp: Giờ đi sớm nhất')).toHaveTextContent(/^Giờ đi sớm nhất$/)
  expect(screen.queryByRole('button', { name: /^Loại xe/ })).not.toBeInTheDocument()
  await user.click(button('Bộ lọc (2)'))
  const sheet = within(await screen.findByRole('dialog', { name: 'Bộ lọc' }))
  expect(sheet.getByRole('button', { name: 'Limousine' })).toHaveAttribute('aria-pressed', 'true')
  expect(sheet.getByRole('group', { name: 'Giờ đi' })).toBeInTheDocument()
  expect(sheet.getByRole('textbox', { name: 'Giá từ' })).toBeInTheDocument()
  expect(sheet.getByRole('textbox', { name: 'Giá đến' })).toBeInTheDocument()
  expect(sheet.getByRole('checkbox', { name: 'Nhà xe Demo Bắc Nam (2)' })).toBeInTheDocument()
  // Applied at once; the sheet stays open for the next choice.
  await user.click(sheet.getByRole('button', { name: 'Xe khách' }))
  expect(onChange).toHaveBeenCalledWith({ category: 'COACH' })
  await user.click(sheet.getByRole('button', { name: 'Xem 2 chuyến' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(button('Bộ lọc (2)')).toHaveFocus()
})

it('điện thoại: đang tải thì nút Xem không ghi số cũ và vẫn đóng được ngăn', async () => {
  asPhone()
  const { user } = setup({}, { total: 2, loading: true })
  await user.click(button('Bộ lọc'))
  const sheet = within(await screen.findByRole('dialog', { name: 'Bộ lọc' }))
  expect(sheet.queryByText('Xem 2 chuyến')).not.toBeInTheDocument()
  expect(screen.queryByText('2 chuyến')).not.toBeInTheDocument()
  // Leaving a price field starts a search in the middle of this very tap; it must still close the sheet.
  await user.click(sheet.getByRole('button', { name: 'Xem chuyến' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})
