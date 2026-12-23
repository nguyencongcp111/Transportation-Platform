import { Badge, Button, Table } from '@mantine/core'
import { IconPlus, IconReceipt2 } from '@tabler/icons-react'
import { useState } from 'react'
import { adminTaxiErrorMessage } from '@/areas/admin/taxi/adminTaxiErrors'
import { useFareRules, useTaxiVehicleTypes } from '@/areas/admin/taxi/api'
import { FareRuleDialog } from '@/areas/admin/taxi/FareRuleDialog'
import { formatDate, formatVnd } from '@/shared/lib/format'
import { PageFrame, QueryPanel, ScrollTable } from '@/shared/ui'

/** Every fare version of every taxi type in one list, newest first. */
export function TaxiFaresPage() {
  const types = useTaxiVehicleTypes()
  const rules = useFareRules(types.data ?? [])
  const [adding, setAdding] = useState(false)

  return (
    <PageFrame
      title="Bảng giá taxi"
      description="Giá = max(giá tối thiểu, giá mở cửa + giá/km × km + giá/phút × phút dự kiến)."
      actions={
        <Button
          leftSection={<IconPlus size={16} />}
          disabled={!types.data?.length}
          onClick={() => setAdding(true)}
        >
          Thêm bảng giá mới
        </Button>
      }
    >
      <QueryPanel
        query={types.data ? rules : types}
        loadingLabel="Đang tải bảng giá"
        errorMessage={adminTaxiErrorMessage}
        empty={
          rules.data?.length === 0 && {
            icon: IconReceipt2,
            title: 'Chưa có bảng giá',
            description: 'Bấm “Thêm bảng giá mới” để đặt giá cho từng loại xe.',
          }
        }
      >
        <ScrollTable
          label="Danh sách bảng giá"
          minWidth={900}
          columns={[
            { label: 'Loại xe' },
            { label: 'Phiên bản' },
            { label: 'Giá mở cửa', align: 'right' },
            { label: 'Giá mỗi km', align: 'right' },
            { label: 'Giá mỗi phút', align: 'right' },
            { label: 'Giá tối thiểu', align: 'right' },
            { label: 'Hiệu lực từ' },
            { label: 'Trạng thái' },
          ]}
        >
          {rules.data?.map(({ type, rule }) => {
            const current = rule.version === type.currentFare.version
            return (
              <Table.Tr key={`${type.code}-${rule.version}`}>
                <Table.Td fw={600}>{type.name}</Table.Td>
                <Table.Td>{rule.version}</Table.Td>
                <Table.Td ta="right">{formatVnd(rule.baseFare)}</Table.Td>
                <Table.Td ta="right">{formatVnd(rule.pricePerKm)}</Table.Td>
                <Table.Td ta="right">{formatVnd(rule.pricePerMinute)}</Table.Td>
                <Table.Td ta="right">{formatVnd(rule.minimumFare)}</Table.Td>
                <Table.Td>{formatDate(rule.effectiveFrom)}</Table.Td>
                <Table.Td>
                  <Badge color={current ? 'green' : 'gray'}>
                    {current ? 'Đang áp dụng' : 'Đã thay thế'}
                  </Badge>
                </Table.Td>
              </Table.Tr>
            )
          })}
        </ScrollTable>
      </QueryPanel>
      {adding && types.data && (
        <FareRuleDialog types={types.data} onClose={() => setAdding(false)} />
      )}
    </PageFrame>
  )
}
