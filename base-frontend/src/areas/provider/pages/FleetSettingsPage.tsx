import { Button, Group, Table, Text, Title } from '@mantine/core'
import { IconArmchair2, IconBus, IconPlus } from '@tabler/icons-react'
import { useId, useState, type ReactNode } from 'react'
import { catalogErrorMessage } from '@/areas/provider/catalog/catalogErrors'
import { useSeatClasses, useVehicleTypes } from '@/areas/provider/fleet/api'
import { CategoryBadge } from '@/areas/provider/fleet/CategoryBadge'
import { SeatClassDialog } from '@/areas/provider/fleet/SeatClassDialog'
import type { SeatClass, VehicleType } from '@/areas/provider/fleet/types'
import { VehicleTypeDialog } from '@/areas/provider/fleet/VehicleTypeDialog'
import { PageFrame, QueryPanel, ScrollTable } from '@/shared/ui'
import classes from './FleetSettingsPage.module.css'

/** Seat classes with amenities (C9) next to vehicle types (C8), each a list of its own. */
export function FleetSettingsPage() {
  return (
    <PageFrame
      title="Hạng ghế & Loại xe"
      description="Hạng ghế kèm tiện ích và các loại xe của nhà xe."
    >
      <div className={classes.columns}>
        <SeatClasses />
        <VehicleTypes />
      </div>
    </PageFrame>
  )
}

function Column({
  title,
  addLabel,
  onAdd,
  children,
}: {
  title: string
  addLabel: string
  onAdd: () => void
  children: ReactNode
}) {
  const titleId = useId()
  return (
    <section className={classes.column} aria-labelledby={titleId}>
      <Group justify="space-between">
        <Title order={2} fz={18} id={titleId}>
          {title}
        </Title>
        <Button leftSection={<IconPlus size={16} />} onClick={onAdd}>
          {addLabel}
        </Button>
      </Group>
      {children}
    </section>
  )
}

function EditButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <Button size="xs" variant="subtle" aria-label={`Sửa ${name}`} onClick={onClick}>
      Sửa
    </Button>
  )
}

function SeatClasses() {
  const query = useSeatClasses()
  const [editing, setEditing] = useState<SeatClass | 'new' | null>(null)
  const seatClasses = query.data ?? []
  return (
    <Column title="Hạng ghế" addLabel="Thêm hạng ghế" onAdd={() => setEditing('new')}>
      <QueryPanel
        query={query}
        loadingLabel="Đang tải hạng ghế"
        errorMessage={catalogErrorMessage}
        empty={
          seatClasses.length === 0 && {
            icon: IconArmchair2,
            title: 'Không có hạng ghế',
            description: 'Bấm “Thêm hạng ghế” để tạo hạng đầu tiên.',
          }
        }
      >
        <ScrollTable
          label="Danh sách hạng ghế"
          minWidth={380}
          columns={[
            { label: 'Tên hạng ghế' },
            { label: 'Tiện ích' },
            { label: 'Thao tác', hidden: true },
          ]}
        >
          {seatClasses.map((c) => (
            <Table.Tr key={c.seatClassId}>
              <Table.Td fw={600}>{c.name}</Table.Td>
              <Table.Td>
                <Text size="sm" c="dimmed">
                  {c.amenities.join(', ') || '—'}
                </Text>
              </Table.Td>
              <Table.Td ta="right">
                <EditButton name={c.name} onClick={() => setEditing(c)} />
              </Table.Td>
            </Table.Tr>
          ))}
        </ScrollTable>
      </QueryPanel>
      {editing && (
        <SeatClassDialog
          existing={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </Column>
  )
}

function VehicleTypes() {
  const query = useVehicleTypes()
  const [editing, setEditing] = useState<VehicleType | 'new' | null>(null)
  const types = query.data ?? []
  return (
    <Column title="Loại xe" addLabel="Thêm loại xe" onAdd={() => setEditing('new')}>
      <QueryPanel
        query={query}
        loadingLabel="Đang tải loại xe"
        errorMessage={catalogErrorMessage}
        empty={
          types.length === 0 && {
            icon: IconBus,
            title: 'Không có loại xe',
            description: 'Bấm “Thêm loại xe” để tạo loại đầu tiên.',
          }
        }
      >
        <ScrollTable
          label="Danh sách loại xe"
          minWidth={380}
          columns={[
            { label: 'Tên loại xe' },
            { label: 'Loại' },
            { label: 'Thao tác', hidden: true },
          ]}
        >
          {types.map((t) => (
            <Table.Tr key={t.vehicleTypeId}>
              <Table.Td fw={600}>{t.name}</Table.Td>
              <Table.Td>
                <CategoryBadge category={t.category} />
              </Table.Td>
              <Table.Td ta="right">
                <EditButton name={t.name} onClick={() => setEditing(t)} />
              </Table.Td>
            </Table.Tr>
          ))}
        </ScrollTable>
      </QueryPanel>
      {editing && (
        <VehicleTypeDialog
          existing={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </Column>
  )
}
