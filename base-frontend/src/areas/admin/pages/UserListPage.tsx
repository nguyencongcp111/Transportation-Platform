import { Anchor, Badge, Box, Button, Group, NativeSelect, Table, TextInput } from '@mantine/core'
import { IconSearch, IconUsers } from '@tabler/icons-react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useUsers } from '@/areas/admin/users/api'
import { USER_STATUS } from '@/areas/admin/users/types'
import { userErrorMessage } from '@/areas/admin/users/userErrors'
import { ROLES, roleLabel } from '@/shared/auth'
import { PageFrame, Panel, QueryPanel, ScrollTable } from '@/shared/ui'

/** Find accounts. Filters live in the URL, so going back from an account keeps them. */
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
    <PageFrame
      title="Tài khoản"
      description="Tìm, khoá và gán vai trò nội bộ."
      toolbar={
        <Panel px={20} py={14}>
          <Group align="flex-end" gap="sm">
            <Box component="form" onSubmit={handleSearch} role="search" flex="1 1 320px">
              <Group align="flex-end" gap="sm" wrap="nowrap">
                <TextInput
                  // Shows what is applied, also after Back.
                  key={filter.query}
                  name="query"
                  label="Tìm tài khoản"
                  placeholder="Email, họ tên, số điện thoại"
                  leftSection={<IconSearch size={16} />}
                  maxLength={100}
                  defaultValue={filter.query}
                  flex={1}
                />
                <Button type="submit">Tìm</Button>
              </Group>
            </Box>
            <NativeSelect
              flex="1 1 160px"
              maw={{ sm: 200 }}
              label="Vai trò"
              value={filter.role}
              onChange={(e) => change('role', e.currentTarget.value)}
              data={[
                { value: '', label: 'Mọi vai trò' },
                ...ROLES.map((role) => ({ value: role, label: roleLabel[role] })),
              ]}
            />
            <NativeSelect
              flex="1 1 160px"
              maw={{ sm: 200 }}
              label="Trạng thái"
              value={filter.status}
              onChange={(e) => change('status', e.currentTarget.value)}
              data={[
                { value: '', label: 'Mọi trạng thái' },
                ...Object.entries(USER_STATUS).map(([value, { label }]) => ({ value, label })),
              ]}
            />
          </Group>
        </Panel>
      }
    >
      <QueryPanel
        query={query}
        loadingLabel="Đang tải tài khoản"
        errorMessage={userErrorMessage}
        empty={
          users.length === 0 && {
            icon: IconUsers,
            title: 'Không tìm thấy tài khoản',
            description: 'Thử từ khoá hoặc bộ lọc khác.',
          }
        }
      >
        <ScrollTable
          // Another search or filter starts again at the top.
          key={params.toString()}
          label="Danh sách tài khoản"
          minWidth={820}
          columns={[
            { label: 'Họ tên' },
            { label: 'Email' },
            { label: 'Số điện thoại' },
            { label: 'Vai trò' },
            { label: 'Trạng thái' },
          ]}
          footer={
            query.hasNextPage && (
              <Button
                variant="light"
                loading={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                Xem thêm
              </Button>
            )
          }
        >
          {users.map((u) => (
            <Table.Tr key={u.id}>
              <Table.Td>
                <Anchor component={Link} fw={600} inherit to={`/admin/users/${u.id}`}>
                  {u.fullName}
                </Anchor>
              </Table.Td>
              <Table.Td>{u.email}</Table.Td>
              <Table.Td>{u.phone ?? '—'}</Table.Td>
              <Table.Td>{u.roles.map((role) => roleLabel[role]).join(', ')}</Table.Td>
              <Table.Td>
                <Badge color={USER_STATUS[u.status].color}>{USER_STATUS[u.status].label}</Badge>
              </Table.Td>
            </Table.Tr>
          ))}
        </ScrollTable>
      </QueryPanel>
    </PageFrame>
  )
}
