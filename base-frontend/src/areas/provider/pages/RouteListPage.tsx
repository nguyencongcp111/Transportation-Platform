import { Alert, Anchor, Badge, Button, Group, Table, Text } from '@mantine/core'
import { IconPlus, IconRoute } from '@tabler/icons-react'
import { useState } from 'react'
import { Link, Outlet } from 'react-router'
import { useRoutes, useSetRouteStatus } from '@/areas/provider/catalog/api'
import { catalogErrorMessage } from '@/areas/provider/catalog/catalogErrors'
import { STATUS_LABEL, type RouteSummary } from '@/areas/provider/catalog/types'
import { PageFrame, QueryPanel, ScrollTable } from '@/shared/ui'

/** The provider's routes; adding or editing one opens a dialog on top. */
export function RouteListPage() {
  const query = useRoutes()
  const setStatus = useSetRouteStatus()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  async function toggle(route: RouteSummary) {
    setError(null)
    setBusy(route.routeId)
    try {
      await setStatus(route.routeId, route.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')
    } catch (e) {
      setError(catalogErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const routes = query.data ?? []
  return (
    <PageFrame
      title="Tuyến đường"
      description="Tuyến và thứ tự điểm đón/trả của nhà xe."
      actions={
        <Button component={Link} to="/provider/routes/new" leftSection={<IconPlus size={16} />}>
          Thêm tuyến
        </Button>
      }
      toolbar={error && <Alert color="red">{error}</Alert>}
    >
      <QueryPanel
        query={query}
        loadingLabel="Đang tải tuyến"
        errorMessage={catalogErrorMessage}
        empty={
          routes.length === 0 && {
            icon: IconRoute,
            title: 'Không có tuyến đường',
            description: 'Bấm “Thêm tuyến” để tạo tuyến đầu tiên.',
          }
        }
      >
        <ScrollTable
          label="Danh sách tuyến đường"
          minWidth={820}
          columns={[
            { label: 'Tên tuyến' },
            { label: 'Lộ trình' },
            { label: 'Số điểm dừng' },
            { label: 'Trạng thái' },
            { label: 'Thao tác', hidden: true },
          ]}
        >
          {routes.map((r) => (
            <Table.Tr key={r.routeId}>
              <Table.Td>
                <Anchor component={Link} to={`/provider/routes/${r.routeId}`} size="sm" fw={600}>
                  {r.name}
                </Anchor>
              </Table.Td>
              <Table.Td>
                <Group gap="sm" wrap="nowrap">
                  <EndStop name={r.firstStopName} address={r.firstStopAddress} />
                  <Text span c="dimmed" aria-label="đến">
                    →
                  </Text>
                  <EndStop name={r.lastStopName} address={r.lastStopAddress} />
                </Group>
              </Table.Td>
              <Table.Td>{r.stopCount}</Table.Td>
              <Table.Td>
                <Badge color={r.status === 'ACTIVE' ? 'green' : 'gray'}>
                  {STATUS_LABEL[r.status]}
                </Badge>
              </Table.Td>
              <Table.Td ta="right">
                <Button
                  size="xs"
                  variant={r.status === 'ACTIVE' ? 'default' : 'light'}
                  loading={busy === r.routeId}
                  onClick={() => void toggle(r)}
                >
                  {r.status === 'ACTIVE' ? 'Ngừng dùng' : 'Dùng lại'}
                </Button>
              </Table.Td>
            </Table.Tr>
          ))}
        </ScrollTable>
      </QueryPanel>
      <Outlet />
    </PageFrame>
  )
}

function EndStop({ name, address }: { name: string | null; address: string | null }) {
  return (
    <div style={{ flex: '1 1 0' }}>
      <Text size="sm" fw={600}>
        {name}
      </Text>
      <Text size="xs" c="dimmed">
        {address}
      </Text>
    </div>
  )
}
