import { Loader, SimpleGrid } from '@mantine/core'
import { IconBuildingStore, IconClock, IconUserCheck, IconUsers } from '@tabler/icons-react'
import { useCount } from '@/areas/admin/overview/api'
import { getErrorMessage } from '@/shared/api/ApiError'
import { formatNumber } from '@/shared/lib/format'
import { DonutChart, ErrorFallback, PageFrame, Panel, StatCard } from '@/shared/ui'

type Count = ReturnType<typeof useCount>

/** undefined while loading, null when the service that owns the number does not answer. */
const shown = (count: Count) =>
  count.data !== undefined ? formatNumber(count.data) : count.isPending ? undefined : null

const outOf = (total: number | undefined, unit: string) =>
  total === undefined ? unit : `trên ${formatNumber(total)} ${unit}`

/** Every number comes from its own list, so one service being down only blanks its own card. */
export function AdminDashboardPage() {
  const users = useCount('/users')
  const activeUsers = useCount('/users?status=ACTIVE')
  const approved = useCount('/providers?status=APPROVED')
  const pending = useCount('/providers?status=PENDING')
  const suspended = useCount('/providers?status=SUSPENDED')
  const drivers = useCount('/drivers')
  const approvedDrivers = useCount('/drivers?status=APPROVED')

  // Rejected applications are not providers of the platform, so the total leaves them out.
  const providers = [approved, pending, suspended]
  const counts = providers.map((count) => count.data)
  const total = counts.some((n) => n === undefined)
    ? undefined
    : counts.reduce<number>((sum, n) => sum + (n ?? 0), 0)

  return (
    <PageFrame
      title="Tổng quan"
      description="Tình hình tài khoản, nhà xe và tài xế trên hệ thống."
      scroll
    >
      <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }} spacing="md">
        <StatCard
          icon={IconUsers}
          label="Tài khoản hoạt động"
          value={shown(activeUsers)}
          note={outOf(users.data, 'tài khoản')}
        />
        <StatCard
          icon={IconBuildingStore}
          label="Nhà xe hoạt động"
          value={shown(approved)}
          note={outOf(total, 'nhà xe')}
        />
        <StatCard
          icon={IconClock}
          label="Nhà xe chờ phê duyệt"
          value={shown(pending)}
          note="hồ sơ"
        />
        <StatCard
          icon={IconUserCheck}
          label="Tài xế hoạt động"
          value={shown(approvedDrivers)}
          note={outOf(drivers.data, 'tài xế')}
        />
      </SimpleGrid>
      {total !== undefined ? (
        <DonutChart
          title="Tỉ lệ nhà xe theo trạng thái"
          unit="nhà xe"
          statusLabel="Trạng thái"
          countLabel="Số nhà xe"
          segments={[
            { label: 'Đang hoạt động', value: approved.data ?? 0, color: '#A8121C' },
            { label: 'Chờ duyệt', value: pending.data ?? 0, color: '#E08A00' },
            { label: 'Dừng hoạt động', value: suspended.data ?? 0, color: '#3B78B5' },
          ]}
        />
      ) : (
        <Panel center>
          {providers.some((count) => count.isError) ? (
            <ErrorFallback
              message={getErrorMessage(providers.find((count) => count.isError)?.error)}
              onRetry={() =>
                providers.filter((c) => c.isError).forEach((count) => void count.refetch())
              }
            />
          ) : (
            <Loader aria-label="Đang tải số liệu" />
          )}
        </Panel>
      )}
    </PageFrame>
  )
}
