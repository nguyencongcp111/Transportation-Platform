import { Anchor, Button, Center, Loader, SegmentedControl, Stack, Table, Text } from '@mantine/core'
import { useState } from 'react'
import { Link } from 'react-router'
import { useDriverReviews } from '@/areas/admin/taxi/api'
import { adminTaxiErrorMessage } from '@/areas/admin/taxi/adminTaxiErrors'
import { STATUS_LABEL, type DriverStatus } from '@/areas/admin/taxi/types'
import { formatDate, formatTime } from '@/shared/lib/format'
import { EmptyState, ErrorFallback, PageHeader } from '@/shared/ui'

const STATUSES: DriverStatus[] = ['PENDING', 'APPROVED', 'REJECTED']

export function DriverReviewListPage() {
  const [status, setStatus] = useState<DriverStatus>('PENDING')
  const query = useDriverReviews(status)
  const rows = query.data?.pages.flatMap((p) => p.content) ?? []

  return (
    <Stack>
      <PageHeader title="Duyệt tài xế" description="Hồ sơ tài xế và xe, cũ nhất trước." />
      <SegmentedControl
        value={status}
        onChange={(value) => setStatus(value as DriverStatus)}
        data={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
      />
      {query.isPending ? (
        <Center py="xl">
          <Loader aria-label="Đang tải hồ sơ" />
        </Center>
      ) : query.isError ? (
        <ErrorFallback
          message={adminTaxiErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState title="Không có hồ sơ" description="Chưa có hồ sơ nào ở trạng thái này." />
      ) : (
        <>
          <Table.ScrollContainer minWidth={640}>
            <Table striped>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Họ tên</Table.Th>
                  <Table.Th>Số điện thoại</Table.Th>
                  <Table.Th>Biển số</Table.Th>
                  <Table.Th>Loại xe</Table.Th>
                  <Table.Th>Nộp lúc</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((row) => (
                  <Table.Tr key={row.driverId}>
                    <Table.Td>
                      <Anchor component={Link} to={`/admin/drivers/${row.driverId}`}>
                        {row.fullName}
                      </Anchor>
                    </Table.Td>
                    <Table.Td>{row.phone}</Table.Td>
                    <Table.Td>{row.plateNumber}</Table.Td>
                    <Table.Td>{row.vehicleTypeCode}</Table.Td>
                    <Table.Td>
                      <Text size="sm">
                        {formatTime(row.submittedAt)} {formatDate(row.submittedAt)}
                      </Text>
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
