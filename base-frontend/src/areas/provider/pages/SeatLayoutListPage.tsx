import { Anchor, Badge, Button, Group, Table } from '@mantine/core'
import { IconArmchair, IconPlus } from '@tabler/icons-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { catalogErrorMessage } from '@/areas/provider/catalog/catalogErrors'
import { useSeatLayouts } from '@/areas/provider/fleet/api'
import { SeatLayoutDialog } from '@/areas/provider/fleet/SeatLayoutDialog'
import { layoutSize } from '@/areas/provider/fleet/types'
import { PageFrame, QueryPanel, ScrollTable } from '@/shared/ui'

/** The provider's seat layouts; a new one starts from a template or a drawn grid. */
export function SeatLayoutListPage() {
  const query = useSeatLayouts()
  const [adding, setAdding] = useState(false)
  const layouts = query.data ?? []
  return (
    <PageFrame
      title="Sơ đồ ghế"
      description="Tạo từ mẫu có sẵn hoặc tự tạo theo số hàng, số cột."
      actions={
        <Button leftSection={<IconPlus size={16} />} onClick={() => setAdding(true)}>
          Thêm sơ đồ
        </Button>
      }
    >
      <QueryPanel
        query={query}
        loadingLabel="Đang tải sơ đồ ghế"
        errorMessage={catalogErrorMessage}
        empty={
          layouts.length === 0 && {
            icon: IconArmchair,
            title: 'Không có sơ đồ ghế',
            description: 'Bấm “Thêm sơ đồ” để tạo sơ đồ đầu tiên.',
          }
        }
      >
        <ScrollTable
          label="Danh sách sơ đồ ghế"
          minWidth={760}
          columns={[
            { label: 'Tên sơ đồ' },
            { label: 'Kích thước' },
            { label: 'Số ghế' },
            { label: 'Hạng ghế' },
            { label: 'Thao tác', hidden: true },
          ]}
        >
          {layouts.map((l) => (
            <Table.Tr key={l.layoutId}>
              <Table.Td>
                <Anchor
                  component={Link}
                  to={`/provider/seat-layouts/${l.layoutId}`}
                  size="sm"
                  fw={600}
                >
                  {l.name}
                </Anchor>
              </Table.Td>
              <Table.Td>{layoutSize(l)}</Table.Td>
              <Table.Td fw={600}>{l.seatCount}</Table.Td>
              <Table.Td>
                <Group gap={6}>
                  {l.seatClassNames.map((name) => (
                    <Badge key={name} color="gray">
                      {name}
                    </Badge>
                  ))}
                </Group>
              </Table.Td>
              <Table.Td ta="right">
                <Button
                  component={Link}
                  to={`/provider/seat-layouts/${l.layoutId}`}
                  size="xs"
                  variant="default"
                  aria-label={`Xem sơ đồ ${l.name}`}
                >
                  Xem sơ đồ
                </Button>
              </Table.Td>
            </Table.Tr>
          ))}
        </ScrollTable>
      </QueryPanel>
      {adding && <SeatLayoutDialog onClose={() => setAdding(false)} />}
    </PageFrame>
  )
}
