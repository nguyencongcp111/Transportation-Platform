import { Anchor, Button, Table } from '@mantine/core'
import { IconBuildingStore } from '@tabler/icons-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useProviderReviews } from '@/areas/admin/providers/api'
import { providerReviewErrorMessage } from '@/areas/admin/providers/providerReviewErrors'
import { PROVIDER_STATUS_LABEL, type ProviderStatus } from '@/areas/admin/providers/types'
import { StatusTabs } from '@/areas/admin/StatusTabs'
import { formatDate, formatTime } from '@/shared/lib/format'
import { PageFrame, QueryPanel, ScrollTable } from '@/shared/ui'

const STATUSES: ProviderStatus[] = ['PENDING', 'APPROVED', 'REJECTED']

export function ProviderReviewListPage() {
  const [status, setStatus] = useState<ProviderStatus>('PENDING')
  const query = useProviderReviews(status)
  const rows = query.data?.pages.flatMap((p) => p.content) ?? []

  return (
    <PageFrame
      title="Duyệt nhà xe"
      description="Hồ sơ đăng ký nhà xe, cũ nhất trước."
      toolbar={
        <StatusTabs
          statuses={STATUSES}
          labels={PROVIDER_STATUS_LABEL}
          value={status}
          onChange={setStatus}
        />
      }
    >
      <QueryPanel
        query={query}
        loadingLabel="Đang tải hồ sơ"
        errorMessage={providerReviewErrorMessage}
        empty={
          rows.length === 0 && {
            icon: IconBuildingStore,
            title: 'Không có hồ sơ',
            description: 'Chưa có hồ sơ nào ở trạng thái này.',
          }
        }
      >
        <ScrollTable
          // Another status starts again at the top.
          key={status}
          label="Danh sách hồ sơ nhà xe"
          minWidth={720}
          columns={[
            { label: 'Tên nhà xe' },
            { label: 'Mã số thuế' },
            { label: 'Số điện thoại' },
            { label: 'Nộp lúc' },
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
          {rows.map((row) => (
            <Table.Tr key={row.providerId}>
              <Table.Td>
                <Anchor component={Link} fw={600} inherit to={`/admin/providers/${row.providerId}`}>
                  {row.name}
                </Anchor>
              </Table.Td>
              <Table.Td>{row.taxCode ?? '—'}</Table.Td>
              <Table.Td>{row.phone ?? '—'}</Table.Td>
              <Table.Td>
                {row.submittedAt
                  ? `${formatTime(row.submittedAt)} ${formatDate(row.submittedAt)}`
                  : '—'}
              </Table.Td>
            </Table.Tr>
          ))}
        </ScrollTable>
      </QueryPanel>
    </PageFrame>
  )
}
