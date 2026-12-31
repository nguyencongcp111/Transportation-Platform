import { Skeleton } from '@mantine/core'
import { usePhone } from '@/shared/lib/usePhone'
import classes from './SeatPageSkeleton.module.css'
import { seatSize } from './seatSize'
import layout from './TripSeatSection.module.css'

/** The outline of the seat map and the ticket; `withHeader` while the trip itself is still unknown. */
export function SeatPageSkeleton({ label, withHeader }: { label: string; withHeader?: boolean }) {
  const phone = usePhone()
  const { width, column, row } = seatSize(3, phone)
  return (
    <div role="status" aria-label={label}>
      {withHeader && <Skeleton h={phone ? 40 : 28} my={phone ? 16 : 8} maw={420} />}
      <div className={layout.columns}>
        <div>
          <Skeleton h={48} mb={16} />
          <Skeleton h={22} maw={420} mb={40} />
          <div
            className={classes.seats}
            style={{
              gridTemplateColumns: `repeat(3, ${width}px)`,
              columnGap: column,
              rowGap: row,
            }}
          >
            {Array.from({ length: 18 }, (_, i) => (
              <Skeleton key={i} h={phone ? 44 : 48} radius={10} />
            ))}
          </div>
        </div>
        <Skeleton h={320} radius={14} />
      </div>
    </div>
  )
}
