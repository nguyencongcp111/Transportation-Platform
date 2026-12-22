import {
  Alert,
  Anchor,
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Stack,
  Table,
  Text,
} from '@mantine/core'
import { useState } from 'react'
import { Link } from 'react-router'
import { useRoutes, useSetRouteStatus } from '@/areas/provider/catalog/api'
import { catalogErrorMessage } from '@/areas/provider/catalog/catalogErrors'
import { STATUS_LABEL, type RouteSummary } from '@/areas/provider/catalog/types'
import { EmptyState, ErrorFallback, PageHeader } from '@/shared/ui'

/** Task 16: the provider's routes. */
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

  return (
    <Stack>
      <PageHeader
        title="Tuyến đường"
        description="Tuyến và thứ tự điểm đón/trả của nhà xe."
        actions={
          <Button component={Link} to="/provider/routes/new">
            Thêm tuyến
          </Button>
        }
      />
      {error && <Alert color="red">{error}</Alert>}
      {query.isPending ? (
        <Center py="xl">
          <Loader aria-label="Đang tải tuyến" />
        </Center>
      ) : query.isError ? (
        <ErrorFallback
          message={catalogErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : query.data.length === 0 ? (
        <EmptyState title="Chưa có tuyến" description="Bấm “Thêm tuyến” để tạo tuyến đầu tiên." />
      ) : (
        <Table.ScrollContainer minWidth={640}>
          <Table striped>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Tên tuyến</Table.Th>
                <Table.Th>Lộ trình</Table.Th>
                <Table.Th>Số điểm dừng</Table.Th>
                <Table.Th>Trạng thái</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {query.data.map((r) => (
                <Table.Tr key={r.routeId}>
                  <Table.Td>
                    <Anchor component={Link} to={`/provider/routes/${r.routeId}`}>
                      {r.name}
                    </Anchor>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">
                      {r.firstStopName} → {r.lastStopName}
                    </Text>
                  </Table.Td>
                  <Table.Td>{r.stopCount}</Table.Td>
                  <Table.Td>
                    <Badge color={r.status === 'ACTIVE' ? 'green' : 'gray'}>
                      {STATUS_LABEL[r.status]}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Group justify="flex-end">
                      <Button
                        size="xs"
                        variant="light"
                        color={r.status === 'ACTIVE' ? 'red' : 'green'}
                        loading={busy === r.routeId}
                        onClick={() => void toggle(r)}
                      >
                        {r.status === 'ACTIVE' ? 'Ngừng dùng' : 'Dùng lại'}
                      </Button>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </Stack>
  )
}
