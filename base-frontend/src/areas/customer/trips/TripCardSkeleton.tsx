import { Skeleton } from '@mantine/core'
import classes from './TripCard.module.css'

/** The outline of a trip card, as tall as the real one. */
export function TripCardSkeleton() {
  return (
    <div className={classes.card} data-testid="trip-skeleton">
      <div className={classes.skeletonTimes}>
        <Skeleton h={24} w={72} />
        <Skeleton h={4} style={{ flex: 1 }} />
        <Skeleton h={24} w={72} />
      </div>
      <div className={classes.info}>
        <Skeleton h={18} w="70%" maw={220} my={3} />
        <Skeleton h={14} w="90%" maw={300} my={4} />
        <Skeleton h={14} w="60%" maw={200} my={4} visibleFrom="sm" />
      </div>
      <div className={classes.compare}>
        <Skeleton h={20} w={92} my={12} />
      </div>
      <div className={classes.price}>
        <Skeleton h={20} w={112} my={2} />
        <Skeleton h={14} w={80} my={4} />
        <Skeleton h={14} w={80} my={4} visibleFrom="sm" />
      </div>
      <div className={classes.action}>
        <Skeleton h={44} w={92} radius={10} />
      </div>
    </div>
  )
}
