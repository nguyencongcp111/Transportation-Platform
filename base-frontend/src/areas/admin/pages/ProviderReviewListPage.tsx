import { Anchor, Button, Center, Loader, SegmentedControl, Stack, Table, Text } from '@mantine/core'
import { useState } from 'react'
import { Link } from 'react-router'
import { useProviderReviews } from '@/areas/admin/providers/api'
import { providerReviewErrorMessage } from '@/areas/admin/providers/providerReviewErrors'
import { PROVIDER_STATUS_LABEL, type ProviderStatus } from '@/areas/admin/providers/types'
import { formatDate, formatTime } from '@/shared/lib/format'
import { EmptyState, ErrorFallback, PageHeader } from '@/shared/ui'

const STATUSES: ProviderStatus[] = ['PENDING', 'APPROVED', 'REJECTED']

export function ProviderReviewListPage() {
  const [status, setStatus] = useState<ProviderStatus>('PENDING')
  const query = useProviderReviews(status)
  const rows = query.data?.pages.flatMap((p) => p.content) ?? []

  return (
    <Stack>
      <PageHeader title="Duyệt nhà xe" description="Hồ sơ đăng ký nhà xe, cũ nhất trước." />
      <SegmentedControl
        value={status}
        onChange={(value) => setStatus(value as ProviderStatus)}
        data={STATUSES.map((s) => ({ value: s, label: PROVIDER_STATUS_LABEL[s] }))}
      />
      {query.isPending ? (
        <Center py="xl">
          <Loader aria-label="Đang tải hồ sơ" />
        </Center>
      ) : query.isError ? (
        <ErrorFallback
          message={providerReviewErrorMessage(query.error)}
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
                  <Table.Th>Tên nhà xe</Table.Th>
                  <Table.Th>Mã số thuế</Table.Th>
                  <Table.Th>Số điện thoại</Table.Th>
                  <Table.Th>Nộp lúc</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((row) => (
                  <Table.Tr key={row.providerId}>
                    <Table.Td>
                      <Anchor component={Link} to={`/admin/providers/${row.providerId}`}>
                        {row.name}
                      </Anchor>
                    </Table.Td>
                    <Table.Td>{row.taxCode ?? '—'}</Table.Td>
                    <Table.Td>{row.phone ?? '—'}</Table.Td>
                    <Table.Td>
                      <Text size="sm">
                        {row.submittedAt
                          ? `${formatTime(row.submittedAt)} ${formatDate(row.submittedAt)}`
                          : '—'}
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
