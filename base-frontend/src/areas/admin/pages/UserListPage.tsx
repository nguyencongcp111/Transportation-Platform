import {
  Anchor,
  Badge,
  Button,
  Center,
  Group,
  Loader,
  NativeSelect,
  Stack,
  Table,
  TextInput,
} from '@mantine/core'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useUsers } from '@/areas/admin/users/api'
import { USER_STATUS } from '@/areas/admin/users/types'
import { userErrorMessage } from '@/areas/admin/users/userErrors'
import { ROLES, roleLabel } from '@/shared/auth'
import { EmptyState, ErrorFallback, PageHeader } from '@/shared/ui'

/** Task 21: find accounts. Filters live in the URL, so going back from an account keeps them. */
export function UserListPage() {
  const [params, setParams] = useSearchParams()
  const filter = {
    query: params.get('query') ?? '',
    role: params.get('role') ?? '',
    status: params.get('status') ?? '',
  }
  const query = useUsers(filter)
  const users = query.data?.pages.flatMap((p) => p.content) ?? []

  const change = (name: keyof typeof filter, value: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(name, value)
      else next.delete(name)
      return next
    })

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    change('query', String(new FormData(event.currentTarget).get('query') ?? '').trim())
  }

  return (
    <Stack>
      <PageHeader title="Tài khoản" description="Tìm, khoá và gán vai trò nội bộ." />
      <Group align="flex-end">
        <form onSubmit={handleSearch} role="search">
          <Group align="flex-end" gap="xs">
            <TextInput
              // Shows what is applied, also after Back.
              key={filter.query}
              name="query"
              label="Tìm tài khoản"
              placeholder="Email, họ tên, số điện thoại"
              maxLength={100}
              defaultValue={filter.query}
            />
            <Button type="submit">Tìm</Button>
          </Group>
        </form>
        <NativeSelect
          label="Vai trò"
          value={filter.role}
          onChange={(e) => change('role', e.currentTarget.value)}
          data={[
            { value: '', label: 'Mọi vai trò' },
            ...ROLES.map((role) => ({ value: role, label: roleLabel[role] })),
          ]}
        />
        <NativeSelect
          label="Trạng thái"
          value={filter.status}
          onChange={(e) => change('status', e.currentTarget.value)}
          data={[
            { value: '', label: 'Mọi trạng thái' },
            ...Object.entries(USER_STATUS).map(([value, { label }]) => ({ value, label })),
          ]}
        />
      </Group>
      {query.isPending ? (
        <Center py="xl">
          <Loader aria-label="Đang tải tài khoản" />
        </Center>
      ) : query.isError ? (
        <ErrorFallback
          message={userErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : users.length === 0 ? (
        <EmptyState title="Không tìm thấy tài khoản" description="Thử từ khoá hoặc bộ lọc khác." />
      ) : (
        <>
          <Table.ScrollContainer minWidth={760}>
            <Table striped>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Họ tên</Table.Th>
                  <Table.Th>Email</Table.Th>
                  <Table.Th>Số điện thoại</Table.Th>
                  <Table.Th>Vai trò</Table.Th>
                  <Table.Th>Trạng thái</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {users.map((u) => (
                  <Table.Tr key={u.id}>
                    <Table.Td>
                      <Anchor component={Link} to={`/admin/users/${u.id}`}>
                        {u.fullName}
                      </Anchor>
                    </Table.Td>
                    <Table.Td>{u.email}</Table.Td>
                    <Table.Td>{u.phone ?? '—'}</Table.Td>
                    <Table.Td>{u.roles.map((role) => roleLabel[role]).join(', ')}</Table.Td>
                    <Table.Td>
                      <Badge color={USER_STATUS[u.status].color}>
                        {USER_STATUS[u.status].label}
                      </Badge>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
          {query.hasNextPage && (
            <Button
              variant="light"
              loading={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              Xem thêm
            </Button>
          )}
        </>
      )}
    </Stack>
  )
}
