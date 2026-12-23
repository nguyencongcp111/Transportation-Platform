import { Badge, Group, Loader, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import {
  IconBus,
  IconCalendarEvent,
  IconCalendarPause,
  IconRoute,
  IconUser,
} from '@tabler/icons-react'
import { catalogErrorMessage } from '@/areas/provider/catalog/catalogErrors'
import { useProviderOverview } from '@/areas/provider/overview/api'
import type { ProviderOverview } from '@/areas/provider/overview/types'
import { useAuth } from '@/shared/auth'
import { formatNumber } from '@/shared/lib/format'
import { DonutChart, ErrorFallback, PageFrame, Panel, StatCard } from '@/shared/ui'

/** The state of the provider: who it is, and how many trips, routes and vehicles it runs. */
export function ProviderDashboardPage() {
  const query = useProviderOverview()
  return (
    <PageFrame title="Tổng quan" description="Tình hình nhà xe hôm nay." scroll>
      {query.isPending ? (
        <Panel center>
          <Loader aria-label="Đang tải số liệu" />
        </Panel>
      ) : !query.data ? (
        <Panel center>
          <ErrorFallback
            message={catalogErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        </Panel>
      ) : (
        <Overview data={query.data} />
      )}
    </PageFrame>
  )
}

function Overview({ data }: { data: ProviderOverview }) {
  const { user } = useAuth()
  const { trips, routes, vehicles } = data
  const active = data.status === 'APPROVED'
  return (
    <>
      <Panel px={20} py={18}>
        <Group gap={16} wrap="nowrap">
          <ThemeIcon variant="light" size={56} radius="xl">
            <IconBus size={28} stroke={1.6} aria-hidden />
          </ThemeIcon>
          <Stack gap={2}>
            <Group gap={12}>
              <Title order={2} fz={20}>
                {data.name}
              </Title>
              <Badge color={active ? 'green' : 'gray'}>
                {active ? 'Đang hoạt động' : 'Dừng hoạt động'}
              </Badge>
            </Group>
            <Group gap={6} wrap="nowrap" c="dimmed">
              <IconUser size={16} stroke={1.6} aria-hidden />
              <Text size="sm">
                Người đại diện:{' '}
                <Text span inherit fw={600} c="black">
                  {user?.fullName}
                </Text>
              </Text>
            </Group>
          </Stack>
        </Group>
      </Panel>
      <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }} spacing="md">
        <StatCard
          icon={IconCalendarEvent}
          label="Chuyến đang bán"
          value={formatNumber(trips.onSale)}
          note="chuyến"
        />
        <StatCard
          icon={IconCalendarPause}
          label="Chuyến dừng bán"
          value={formatNumber(trips.saleClosed)}
          note="chuyến"
        />
        <StatCard
          icon={IconRoute}
          label="Tuyến hoạt động"
          value={formatNumber(routes.active)}
          note={`trên ${formatNumber(routes.total)} tuyến`}
        />
        <StatCard
          icon={IconBus}
          label="Xe hoạt động"
          value={formatNumber(vehicles.active)}
          note={`trên ${formatNumber(vehicles.total)} xe`}
        />
      </SimpleGrid>
      <DonutChart
        title="Tỉ lệ chuyến xe theo trạng thái"
        unit="chuyến"
        statusLabel="Trạng thái"
        countLabel="Số chuyến"
        segments={[
          { label: 'Đang bán', value: trips.onSale, color: '#A8121C' },
          { label: 'Dừng bán', value: trips.saleClosed, color: '#E08A00' },
          { label: 'Nháp', value: trips.draft, color: '#3B78B5' },
        ]}
      />
    </>
  )
}
