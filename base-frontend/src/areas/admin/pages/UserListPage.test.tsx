import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { USER_ID, adminUser, json, page } from '@/areas/admin/users/testData'
import type { AdminUser } from '@/areas/admin/users/types'
import { renderRoute } from '@/test/render'

function backend(users: AdminUser[]) {
  const searches: URLSearchParams[] = []
  const extra = (url: string) => {
    if (!url.includes('/users?')) return undefined
    searches.push(new URLSearchParams(url.split('?')[1]))
    return json(page(users))
  }
  return { searches, extra }
}

it('tìm và lọc gửi đúng tham số', async () => {
  const { searches, extra } = backend([adminUser({ status: 'LOCKED' })])
  const { user } = renderRoute('/admin/users', { signedInAs: 'admin', extra })
  expect(await screen.findByRole('link', { name: 'Trần Bình' })).toHaveAttribute(
    'href',
    `/admin/users/${USER_ID}`,
  )
  expect(screen.getByRole('cell', { name: 'Đã khoá' })).toBeInTheDocument()
  expect(searches[0].has('query')).toBe(false)

  await user.type(screen.getByLabelText('Tìm tài khoản'), ' binh ')
  expect(searches).toHaveLength(1) // not on every key
  await user.click(screen.getByRole('button', { name: 'Tìm' }))
  await waitFor(() => expect(searches.at(-1)?.get('query')).toBe('binh'))
  await user.selectOptions(screen.getByLabelText('Vai trò'), 'supporter')
  await waitFor(() => expect(searches.at(-1)?.get('role')).toBe('supporter'))
  await user.selectOptions(screen.getByLabelText('Trạng thái'), 'LOCKED')
  await waitFor(() => expect(searches.at(-1)?.get('status')).toBe('LOCKED'))
  expect(searches.at(-1)?.get('query')).toBe('binh')
})

it('không có kết quả', async () => {
  renderRoute('/admin/users?query=khong-co', { signedInAs: 'admin', extra: backend([]).extra })
  expect(await screen.findByText('Không tìm thấy tài khoản')).toBeInTheDocument()
  expect(screen.getByLabelText('Tìm tài khoản')).toHaveValue('khong-co')
})

it('menu Quản trị có mục Tài khoản', async () => {
  renderRoute('/admin', { signedInAs: 'admin', extra: backend([]).extra })
  expect(await screen.findByRole('link', { name: 'Tài khoản' })).toHaveAttribute(
    'href',
    '/admin/users',
  )
})
