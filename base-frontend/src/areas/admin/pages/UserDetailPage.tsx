import {
  Alert,
  Badge,
  Button,
  Card,
  Center,
  Group,
  Loader,
  Modal,
  Stack,
  Switch,
  Text,
  Textarea,
  Title,
} from '@mantine/core'
import { useState } from 'react'
import { useParams } from 'react-router'
import { useUser, useUserActions, useUserAudit } from '@/areas/admin/users/api'
import {
  ASSIGNABLE_ROLES,
  USER_STATUS,
  type AdminUser,
  type AssignableRole,
  type UserAuditEntry,
} from '@/areas/admin/users/types'
import { userErrorMessage } from '@/areas/admin/users/userErrors'
import { roleLabel, useAuth } from '@/shared/auth'
import { formatDate, formatTime } from '@/shared/lib/format'
import { ErrorFallback, PageHeader } from '@/shared/ui'

const dateTime = (iso: string) => `${formatTime(iso)} ${formatDate(iso)}`

/** Task 21: one account – lock or unlock it, assign internal roles, and read what was changed. */
export function UserDetailPage() {
  const { userId = '' } = useParams()
  const query = useUser(userId)
  if (query.isPending) {
    return (
      <Center py="xl">
        <Loader aria-label="Đang tải tài khoản" />
      </Center>
    )
  }
  if (!query.data) {
    return (
      <ErrorFallback message={userErrorMessage(query.error)} onRetry={() => void query.refetch()} />
    )
  }
  return <Account key={userId} account={query.data} />
}

type Pending = { kind: 'lock' } | { kind: 'role'; role: AssignableRole; granted: boolean }

function Account({ account }: { account: AdminUser }) {
  const { user } = useAuth()
  const { lock, unlock, setRole } = useUserActions(account.id)
  // Kept while the dialog closes, so that it does not turn into another one on its way out.
  const [pending, setPending] = useState<Pending>({ kind: 'lock' })
  const [opened, setOpened] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonMissing, setReasonMissing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const isOwn = user?.id === account.id
  const status = USER_STATUS[account.status]
  const otherRoles = account.roles.filter(
    (role) => !(ASSIGNABLE_ROLES as readonly string[]).includes(role),
  )

  function ask(next: Pending) {
    setError(null)
    setReason('')
    setReasonMissing(false)
    setPending(next)
    setOpened(true)
  }

  async function run(action: () => Promise<void>) {
    setError(null)
    setSaving(true)
    try {
      await action()
      setOpened(false)
    } catch (e) {
      setError(userErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  function confirm() {
    if (pending.kind === 'role') {
      void run(() => setRole(pending.role, pending.granted))
      return
    }
    const trimmed = reason.trim()
    setReasonMissing(!trimmed)
    if (trimmed) void run(() => lock(trimmed))
  }

  const failure = error && <Alert color="red">{error}</Alert>
  return (
    <Stack>
      <PageHeader title={account.fullName} description={account.email} />
      {!opened && failure}
      {isOwn && <Alert color="blue">Không thể tự thay đổi tài khoản của mình.</Alert>}
      <Card withBorder>
        <Stack gap="xs" align="flex-start">
          <Badge color={status.color}>{status.label}</Badge>
          <Text>Số điện thoại: {account.phone ?? '—'}</Text>
          <Text>Tạo lúc: {dateTime(account.createdAt)}</Text>
          {account.status === 'ACTIVE' ? (
            <Button color="red" disabled={isOwn} onClick={() => ask({ kind: 'lock' })}>
              Khoá tài khoản
            </Button>
          ) : (
            <Button disabled={isOwn} loading={saving} onClick={() => void run(unlock)}>
              Mở khoá
            </Button>
          )}
        </Stack>
      </Card>
      <Card withBorder>
        <Stack gap="sm">
          <Title order={2} size="h4">
            Vai trò
          </Title>
          {ASSIGNABLE_ROLES.map((role) => (
            <Switch
              key={role}
              label={roleLabel[role]}
              checked={account.roles.includes(role)}
              disabled={isOwn || saving}
              onChange={(e) => ask({ kind: 'role', role, granted: e.currentTarget.checked })}
            />
          ))}
          {otherRoles.map((role) => (
            <Group key={role} gap="xs">
              <Badge variant="light">{roleLabel[role]}</Badge>
              {role !== 'customer' && (
                <Text size="sm" c="dimmed">
                  Cấp qua duyệt hồ sơ
                </Text>
              )}
            </Group>
          ))}
        </Stack>
      </Card>
      <AuditLog userId={account.id} />

      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title={pending.kind === 'role' ? 'Đổi vai trò' : 'Khoá tài khoản'}
      >
        <Stack>
          {failure}
          {pending.kind === 'role' ? (
            <>
              <Text>
                {pending.granted ? 'Gán' : 'Gỡ'} vai trò <b>{roleLabel[pending.role]}</b>{' '}
                {pending.granted ? 'cho' : 'của'} {account.fullName} ({account.email})?
              </Text>
              {!pending.granted && (
                <Text size="sm">Phiên đang mở có thể còn giữ quyền cũ tối đa 15 phút.</Text>
              )}
            </>
          ) : (
            <>
              <Text size="sm">
                Người dùng bị đăng xuất; phiên đang mở có thể còn hoạt động tối đa 15 phút.
              </Text>
              <Textarea
                label="Lý do khoá"
                withAsterisk
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.currentTarget.value)}
                error={reasonMissing && 'Vui lòng nhập lý do khoá.'}
              />
            </>
          )}
          <Group justify="flex-end">
            <Button variant="default" disabled={saving} onClick={() => setOpened(false)}>
              Huỷ
            </Button>
            <Button
              color={pending.kind === 'role' ? undefined : 'red'}
              loading={saving}
              onClick={confirm}
            >
              {pending.kind === 'role' ? 'Xác nhận' : 'Xác nhận khoá'}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  )
}

const describe = ({ action, role }: UserAuditEntry) => {
  const name = role ? roleLabel[role] : ''
  return {
    LOCK: 'Khoá tài khoản',
    UNLOCK: 'Mở khoá tài khoản',
    GRANT_ROLE: `Gán vai trò ${name}`,
    REVOKE_ROLE: `Gỡ vai trò ${name}`,
  }[action]
}

function AuditLog({ userId }: { userId: string }) {
  const query = useUserAudit(userId)
  const entries = query.data?.pages.flatMap((p) => p.content) ?? []
  return (
    <Card withBorder>
      <Stack gap="sm">
        <Title order={2} size="h4">
          Nhật ký thao tác
        </Title>
        {query.isPending ? (
          <Loader size="sm" aria-label="Đang tải nhật ký" />
        ) : query.isError ? (
          <ErrorFallback
            message={userErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        ) : entries.length === 0 ? (
          <Text c="dimmed">Chưa có thao tác nào.</Text>
        ) : (
          entries.map((entry) => (
            <div key={entry.id}>
              <Text fw={600}>{describe(entry)}</Text>
              {entry.reason && <Text size="sm">Lý do: {entry.reason}</Text>}
              <Text size="sm" c="dimmed">
                {dateTime(entry.occurredAt)} · {entry.actorEmail}
              </Text>
            </div>
          ))
        )}
        {query.hasNextPage && (
          <Button
            variant="light"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            Xem thêm
          </Button>
        )}
      </Stack>
    </Card>
  )
}
