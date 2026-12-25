import { screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import {
  OWN_ID,
  USER_ID,
  adminUser,
  auditEntry,
  json,
  page,
  problemJson,
} from '@/areas/admin/users/testData'
import type { AdminUser, UserAuditEntry } from '@/areas/admin/users/types'
import { callsTo } from '@/test/authServer'
import { renderRoute } from '@/test/render'

/** Keeps the account in memory, so a reload shows the effect of a change. */
function open(account: AdminUser, options: { failure?: Response; audit?: UserAuditEntry[] } = {}) {
  let current = account
  const base = `/users/${account.id}`
  return renderRoute(`/admin${base}`, {
    signedInAs: 'admin',
    extra: (url, init) => {
      if (url.includes(`${base}/audit-log`)) return json(page(options.audit ?? []))
      if (!url.includes(base)) return undefined
      if ((init.method ?? 'GET') === 'GET') return json(current)
      if (options.failure) return options.failure.clone()
      if (url.endsWith('/lock')) current = { ...current, status: 'LOCKED' }
      if (url.endsWith('/unlock')) current = { ...current, status: 'ACTIVE' }
      if (url.endsWith('/roles/supporter'))
        current = {
          ...current,
          roles: init.method === 'PUT' ? [...current.roles, 'supporter'] : ['customer'],
        }
      return json(current)
    },
  })
}

const dialog = async () => within(await screen.findByRole('dialog'))

it('khoá cần lý do rồi hiện Đã khoá', async () => {
  const { user, fetchMock } = open(adminUser())
  expect(await screen.findByText('Đang hoạt động')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Khoá tài khoản' }))
  const modal = await dialog()
  expect(
    modal.getByText('Người dùng bị đăng xuất; phiên đang mở có thể còn hoạt động tối đa 15 phút.'),
  ).toBeInTheDocument()
  await user.click(modal.getByRole('button', { name: 'Xác nhận khoá' }))
  expect(modal.getByText('Vui lòng nhập lý do khoá.')).toBeInTheDocument()
  expect(callsTo(fetchMock, '/lock')).toHaveLength(0)
  await user.type(modal.getByLabelText(/Lý do khoá/), ' Gian lận vé ')
  await user.click(modal.getByRole('button', { name: 'Xác nhận khoá' }))
  expect(await screen.findByText('Đã khoá')).toBeInTheDocument()
  expect(JSON.parse(String(callsTo(fetchMock, '/lock')[0][1]?.body))).toEqual({
    reason: 'Gian lận vé',
  })
})

it('mở khoá', async () => {
  const { user, fetchMock } = open(adminUser({ status: 'LOCKED' }))
  await user.click(await screen.findByRole('button', { name: 'Mở khoá' }))
  expect(await screen.findByText('Đang hoạt động')).toBeInTheDocument()
  expect(callsTo(fetchMock, `/users/${USER_ID}/unlock`)).toHaveLength(1)
})

it('gán vai trò hỗ trợ cần xác nhận', async () => {
  const { user, fetchMock } = open(adminUser())
  const changes = () => callsTo(fetchMock, '/roles/supporter').map(([, init]) => init?.method)
  await user.click(await screen.findByRole('switch', { name: 'Nhân viên hỗ trợ' }))
  await user.click((await dialog()).getByRole('button', { name: 'Huỷ' }))
  expect(changes()).toEqual([])
  expect(screen.getByRole('switch', { name: 'Nhân viên hỗ trợ' })).not.toBeChecked()

  await user.click(screen.getByRole('switch', { name: 'Nhân viên hỗ trợ' }))
  await user.click((await dialog()).getByRole('button', { name: 'Xác nhận' }))
  await waitFor(() =>
    expect(screen.getByRole('switch', { name: 'Nhân viên hỗ trợ' })).toBeChecked(),
  )
  await user.click(screen.getByRole('switch', { name: 'Nhân viên hỗ trợ' }))
  await user.click((await dialog()).getByRole('button', { name: 'Xác nhận' }))
  await waitFor(() => expect(changes()).toEqual(['PUT', 'DELETE']))
})

it('không cho sửa vai trò nhà cung cấp', async () => {
  open(adminUser({ roles: ['customer', 'provider'] }))
  expect(await screen.findByText('Nhà cung cấp')).toBeInTheDocument()
  expect(screen.getByText('Cấp qua duyệt hồ sơ')).toBeInTheDocument()
  expect(screen.getAllByRole('switch')).toHaveLength(2)
  expect(screen.queryByRole('switch', { name: 'Nhà cung cấp' })).not.toBeInTheDocument()
})

it('tài khoản của chính mình thì khoá các nút', async () => {
  open(adminUser({ id: OWN_ID, roles: ['admin'] }))
  expect(await screen.findByText('Không thể tự thay đổi tài khoản của mình.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Khoá tài khoản' })).toBeDisabled()
  for (const control of screen.getAllByRole('switch')) expect(control).toBeDisabled()
})

it.each([
  ['CANNOT_CHANGE_OWN_ACCOUNT', 409, 'Không thể tự thay đổi tài khoản của mình.'],
  ['ROLE_NOT_GRANTABLE', 422, 'Vai trò này không gán hoặc gỡ được ở đây.'],
  ['FORBIDDEN', 403, 'Bạn không còn quyền quản trị.'],
])('lỗi %s hiện tiếng Việt', async (code, status, message) => {
  const { user } = open(adminUser(), { failure: problemJson(status, code) })
  await user.click(await screen.findByRole('switch', { name: 'Quản trị viên' }))
  const modal = await dialog()
  await user.click(modal.getByRole('button', { name: 'Xác nhận' }))
  expect(await modal.findByText(message)).toBeInTheDocument()
  expect(screen.getByRole('switch', { name: 'Quản trị viên', hidden: true })).not.toBeChecked()
})

it('nhật ký hiện người thao tác và lý do', async () => {
  open(adminUser(), {
    audit: [
      auditEntry({ id: 'log-2', action: 'GRANT_ROLE', role: 'supporter', reason: null }),
      auditEntry(),
    ],
  })
  expect(await screen.findByText('Gán vai trò Nhân viên hỗ trợ')).toBeInTheDocument()
  expect(screen.getByText('Lý do: Gian lận vé')).toBeInTheDocument()
  // The account popup in the header also holds the signed-in user's email.
  expect(within(screen.getByRole('main')).getAllByText(/an@mail\.com/)).toHaveLength(2)
})

it('gỡ vai trò thì báo quyền cũ còn hiệu lực tối đa 15 phút', async () => {
  const { user } = open(adminUser({ roles: ['customer', 'supporter'] }))
  await user.click(await screen.findByRole('switch', { name: 'Nhân viên hỗ trợ' }))
  expect(
    (await dialog()).getByText('Phiên đang mở có thể còn giữ quyền cũ tối đa 15 phút.'),
  ).toBeInTheDocument()
})

it('hộp đổi vai trò không nháy thành hộp khoá khi đang đóng', async () => {
  const { user } = open(adminUser())
  await user.click(await screen.findByRole('switch', { name: 'Nhân viên hỗ trợ' }))
  const modal = await dialog()
  let flashed = false
  const observer = new MutationObserver(() => {
    flashed ||= screen.queryByText('Lý do khoá') !== null
  })
  observer.observe(document.body, { childList: true, subtree: true })
  await user.click(modal.getByRole('button', { name: 'Huỷ' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  observer.disconnect()
  expect(flashed).toBe(false)
})
