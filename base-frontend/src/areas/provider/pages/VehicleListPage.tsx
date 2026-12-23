import { Alert, Badge, Button, Group, Table } from '@mantine/core'
import { IconBus, IconPlus } from '@tabler/icons-react'
import { useState } from 'react'
import { catalogErrorMessage } from '@/areas/provider/catalog/catalogErrors'
import { STATUS_LABEL } from '@/areas/provider/catalog/types'
import { useFleetActions, useVehicles } from '@/areas/provider/fleet/api'
import { CategoryBadge } from '@/areas/provider/fleet/CategoryBadge'
import type { Vehicle } from '@/areas/provider/fleet/types'
import { VehicleDialog } from '@/areas/provider/fleet/VehicleDialog'
import { PageFrame, QueryPanel, ScrollTable } from '@/shared/ui'

/** The provider's coaches and limousines (plan C11). */
export function VehicleListPage() {
  const query = useVehicles()
  const { setVehicleStatus } = useFleetActions()
  const [editing, setEditing] = useState<Vehicle | 'new' | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const vehicles = query.data ?? []

  async function toggle(v: Vehicle) {
    setFailure(null)
    setBusy(v.vehicleId)
    try {
      await setVehicleStatus(v.vehicleId, v.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')
    } catch (e) {
      setFailure(catalogErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <PageFrame
      title="Xe"
      description="Xe của nhà xe, loại xe và sơ đồ ghế đang dùng."
      actions={
        <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
          Thêm xe
        </Button>
      }
      toolbar={failure && <Alert color="red">{failure}</Alert>}
    >
      <QueryPanel
        query={query}
        loadingLabel="Đang tải danh sách xe"
        errorMessage={catalogErrorMessage}
        empty={
          vehicles.length === 0 && {
            icon: IconBus,
            title: 'Không có xe',
            description: 'Bấm “Thêm xe” để thêm xe đầu tiên.',
          }
        }
      >
        <ScrollTable
          label="Danh sách xe"
          minWidth={860}
          columns={[
            { label: 'Biển số' },
            { label: 'Loại xe' },
            { label: 'Sơ đồ ghế' },
            { label: 'Trạng thái' },
            { label: 'Thao tác', hidden: true },
          ]}
        >
          {vehicles.map((v) => (
            <Table.Tr key={v.vehicleId}>
              <Table.Td fw={600} style={{ whiteSpace: 'nowrap' }}>
                {v.plate}
              </Table.Td>
              <Table.Td>
                <Group gap="xs">
                  {v.vehicleType.name}
                  <CategoryBadge category={v.vehicleType.category} />
                </Group>
              </Table.Td>
              <Table.Td>
                {v.layout.name} ({v.layout.seatCount} chỗ)
              </Table.Td>
              <Table.Td>
                <Badge color={v.status === 'ACTIVE' ? 'green' : 'gray'}>
                  {STATUS_LABEL[v.status]}
                </Badge>
              </Table.Td>
              <Table.Td>
                <Group justify="flex-end" gap="xs" wrap="nowrap">
                  <Button
                    size="xs"
                    variant="subtle"
                    aria-label={`Sửa ${v.plate}`}
                    onClick={() => setEditing(v)}
                  >
                    Sửa
                  </Button>
                  <Button
                    size="xs"
                    variant={v.status === 'ACTIVE' ? 'default' : 'light'}
                    loading={busy === v.vehicleId}
                    onClick={() => void toggle(v)}
                  >
                    {v.status === 'ACTIVE' ? 'Ngừng dùng' : 'Dùng lại'}
                  </Button>
                </Group>
              </Table.Td>
            </Table.Tr>
          ))}
        </ScrollTable>
      </QueryPanel>
      {editing && (
        <VehicleDialog
          existing={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </PageFrame>
  )
}
