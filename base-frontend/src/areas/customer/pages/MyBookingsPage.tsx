import { Button, Tabs, Title } from '@mantine/core'
import { IconTicket } from '@tabler/icons-react'
import { Link, useSearchParams } from 'react-router'
import { getErrorMessage } from '@/shared/api/ApiError'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { EmptyState, ErrorFallback } from '@/shared/ui'
import { MY_BOOKINGS } from '@/areas/customer/booking/bookingLinks'
import { useMyBookings } from '@/areas/customer/booking/order/api'
import { BookingRow, BookingRowSkeleton } from '@/areas/customer/booking/order/BookingRow'
import { RequireCustomer } from '@/areas/customer/booking/order/RequireCustomer'
import type { BookingGroup } from '@/areas/customer/booking/order/types'
import classes from './MyBookingsPage.module.css'

/** `name` is the tab in the address; the first tab needs none. */
const TABS: { group: BookingGroup; name: string; label: string; empty: string }[] = [
  { group: 'UPCOMING', name: '', label: 'Sắp đi', empty: 'Chưa có chuyến nào sắp đi' },
  { group: 'PAST', name: 'past', label: 'Đã đi', empty: 'Bạn chưa có chuyến nào đã đi.' },
  {
    group: 'ENDED',
    name: 'ended',
    label: 'Đã huỷ',
    empty: 'Bạn chưa có đơn nào đã huỷ hoặc hết hạn.',
  },
]

/** Every booking of the customer, by where it stands. */
export function MyBookingsPage() {
  usePageTitle(MY_BOOKINGS.label)
  const [params, setParams] = useSearchParams()
  const current = TABS.find(({ name }) => name === params.get('tab')) ?? TABS[0]
  return (
    <div className={classes.page}>
      <Title order={1} className={classes.title}>
        {MY_BOOKINGS.label}
      </Title>
      <RequireCustomer loading={<ListSkeleton />}>
        {() => (
          <Tabs
            value={current.group}
            // A new history entry: Back returns to the tab before.
            onChange={(group) => {
              const { name } = TABS.find((tab) => tab.group === group)!
              setParams(name ? { tab: name } : {})
            }}
            keepMounted={false}
            classNames={{ list: classes.tabs, tab: classes.tab, panel: classes.panel }}
          >
            <Tabs.List aria-label="Nhóm đơn">
              {TABS.map(({ group, label }) => (
                <Tabs.Tab key={group} value={group}>
                  {label}
                </Tabs.Tab>
              ))}
            </Tabs.List>
            {TABS.map(({ group, empty }) => (
              <Tabs.Panel key={group} value={group}>
                <BookingList group={group} empty={empty} />
              </Tabs.Panel>
            ))}
          </Tabs>
        )}
      </RequireCustomer>
    </div>
  )
}

function BookingList({ group, empty }: { group: BookingGroup; empty: string }) {
  const query = useMyBookings(group)
  if (query.isPending) return <ListSkeleton />
  // With a list on screen, a failed reload or "Xem thêm" does not take it away.
  if (!query.data) {
    return (
      <ErrorFallback
        title="Chưa tải được danh sách đơn"
        message={getErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    )
  }
  const bookings = query.data.pages.flatMap((page) => page.content)
  if (bookings.length === 0) {
    const upcoming = group === 'UPCOMING'
    return (
      <EmptyState
        icon={IconTicket}
        title={empty}
        titleOrder={2}
        description={upcoming ? 'Vé bạn đặt sẽ hiện ở đây.' : undefined}
        action={
          upcoming && (
            <Button component={Link} to="/" mt="xs">
              Tìm chuyến
            </Button>
          )
        }
      />
    )
  }
  return (
    <>
      <ul className={classes.list} aria-label="Danh sách đơn">
        {bookings.map((booking) => (
          <li key={booking.bookingId}>
            <BookingRow booking={booking} group={group} />
          </li>
        ))}
      </ul>
      {query.isFetchNextPageError && (
        <p role="alert" className={classes.moreFailed}>
          Chưa tải được thêm đơn, vui lòng bấm lại.
        </p>
      )}
      {query.hasNextPage && (
        <Button
          variant="default"
          className={classes.more}
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          Xem thêm
        </Button>
      )}
    </>
  )
}

function ListSkeleton() {
  return (
    <div className={classes.list} role="status" aria-label="Đang tải đơn">
      <BookingRowSkeleton />
      <BookingRowSkeleton />
      <BookingRowSkeleton />
    </div>
  )
}
