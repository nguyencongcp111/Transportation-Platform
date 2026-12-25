import { Anchor, Button, Table } from '@mantine/core'
import { IconUserCheck } from '@tabler/icons-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useDriverReviews, useTaxiVehicleTypes } from '@/areas/admin/taxi/api'
import { adminTaxiErrorMessage } from '@/areas/admin/taxi/adminTaxiErrors'
import { STATUS_LABEL, type DriverStatus } from '@/areas/admin/taxi/types'
import { StatusTabs } from '@/areas/admin/StatusTabs'
import { formatDate, formatTime } from '@/shared/lib/format'
import { PageFrame, QueryPanel, ScrollTable } from '@/shared/ui'

const STATUSES: DriverStatus[] = ['PENDING', 'APPROVED', 'REJECTED']

export function DriverReviewListPage() {
  const [status, setStatus] = useState<DriverStatus>('PENDING')
  const query = useDriverReviews(status)
  const types = useTaxiVehicleTypes()
  const rows = query.data?.pages.flatMap((p) => p.content) ?? []

  return (
    <PageFrame
      title="Duyệt tài xế"
      description="Hồ sơ tài xế và xe, cũ nhất trước."
      toolbar={
        <StatusTabs statuses={STATUSES} labels={STATUS_LABEL} value={status} onChange={setStatus} />
      }
    >
      <QueryPanel
        query={query}
        loadingLabel="Đang tải hồ sơ"
        errorMessage={adminTaxiErrorMessage}
        empty={
          rows.length === 0 && {
            icon: IconUserCheck,
            title: 'Không có hồ sơ',
            description: 'Chưa có hồ sơ nào ở trạng thái này.',
          }
        }
      >
        <ScrollTable
          // Another status starts again at the top.
          key={status}
          label="Danh sách hồ sơ tài xế"
          minWidth={720}
          columns={[
            { label: 'Họ tên' },
            { label: 'Số điện thoại' },
            { label: 'Biển số' },
            { label: 'Loại xe' },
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
            <Table.Tr key={row.driverId}>
              <Table.Td>
                <Anchor component={Link} fw={600} inherit to={`/admin/drivers/${row.driverId}`}>
                  {row.fullName}
                </Anchor>
              </Table.Td>
              <Table.Td>{row.phone}</Table.Td>
              <Table.Td>{row.plateNumber}</Table.Td>
              <Table.Td>
                {types.data?.find((t) => t.code === row.vehicleTypeCode)?.name ??
                  row.vehicleTypeCode}
              </Table.Td>
              <Table.Td>
                {formatTime(row.submittedAt)} {formatDate(row.submittedAt)}
              </Table.Td>
            </Table.Tr>
          ))}
        </ScrollTable>
      </QueryPanel>
    </PageFrame>
  )
}
