import { Alert, Center, Loader, Stack } from '@mantine/core'
import { useReducer, useState } from 'react'
import { ApiError, getErrorMessage } from '@/shared/api/ApiError'
import { EmptyState, ErrorFallback } from '@/shared/ui'
import { useTripSeatMap } from './api'
import { CustomerSeatMap } from './CustomerSeatMap'
import { SeatSelectionBar } from './SeatSelectionBar'
import { reconcileSelection, toggleSeat } from './seatSelection'
import type { TripSeatMap, TripSeatView } from './types'

type Notice = { kind: 'lost'; codes: string[] } | { kind: 'limit'; max: number }

type Picking = { selected: string[]; notice: Notice | null }

type PickingAction =
  | { type: 'toggle'; seat: TripSeatView; max: number }
  | { type: 'sync'; map: TripSeatMap }
  | { type: 'dismiss' }

/** Every click and every new map works from the latest state, so quick taps are never lost. */
function picking(state: Picking, action: PickingAction): Picking {
  switch (action.type) {
    case 'toggle': {
      const next = toggleSeat(state.selected, action.seat, action.max)
      return {
        selected: next.selected,
        notice:
          next.refused === 'LIMIT_REACHED' ? { kind: 'limit', max: action.max } : state.notice,
      }
    }
    case 'sync': {
      const next = reconcileSelection(state.selected, action.map)
      if (next.selected.length === state.selected.length && !next.lost.length) return state
      return {
        selected: next.selected,
        notice: next.lost.length
          ? { kind: 'lost', codes: next.lost.map((s) => s.seatCode) }
          : state.notice,
      }
    }
    case 'dismiss':
      return { ...state, notice: null }
  }
}

/**
 * Step 1 of booking: the seat map, what is picked and the total. The map reloads on its own; seats that
 * someone else takes meanwhile leave the selection, and the customer is told on the map (U6).
 */
export function TripSeatSection({ tripId }: { tripId: string }) {
  const query = useTripSeatMap(tripId)
  const [{ selected, notice }, dispatch] = useReducer(picking, { selected: [], notice: null })
  const [seen, setSeen] = useState<TripSeatMap | undefined>(undefined)

  // Each new answer from the server is checked against the selection while rendering, not in an effect.
  if (query.data && query.data !== seen) {
    setSeen(query.data)
    dispatch({ type: 'sync', map: query.data })
  }

  if (query.isPending) {
    return (
      <Center py="xl">
        <Loader aria-label="Đang tải sơ đồ ghế" />
      </Center>
    )
  }
  // Only a first load that fails replaces the map; a failed background refresh keeps the last map.
  if (!query.data) {
    return query.error instanceof ApiError && query.error.status === 404 ? (
      <EmptyState
        title="Chuyến này chưa mở chọn ghế"
        description="Nhà xe chưa mở bán vé cho chuyến này trên nền tảng."
      />
    ) : (
      <ErrorFallback message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} />
    )
  }

  const map = query.data
  const toggle = (seat: TripSeatView) =>
    dispatch({ type: 'toggle', seat, max: map.maxSeatsPerBooking })

  const refreshFailed = query.isError ? (
    <Alert color="orange" variant="light">
      Không cập nhật được tình trạng ghế, đang thử lại…
    </Alert>
  ) : null

  const message = !map.onSale ? (
    <Alert color="gray" variant="light">
      Chuyến đã ngừng bán vé.
    </Alert>
  ) : notice ? (
    <Alert
      color={notice.kind === 'lost' ? 'yellow' : 'blue'}
      variant="light"
      withCloseButton
      closeButtonLabel="Đóng thông báo"
      onClose={() => dispatch({ type: 'dismiss' })}
    >
      {notice.kind === 'lost'
        ? `Ghế ${notice.codes.join(', ')} vừa có người giữ, vui lòng chọn ghế khác.`
        : `Mỗi đơn tối đa ${notice.max} ghế.`}
    </Alert>
  ) : null

  return (
    <>
      <CustomerSeatMap
        seats={map.seats}
        selected={selected}
        onToggle={toggle}
        disabled={!map.onSale}
        notice={
          refreshFailed || message ? (
            <Stack gap="xs">
              {refreshFailed}
              {message}
            </Stack>
          ) : null
        }
      />
      <SeatSelectionBar seats={map.seats} selected={selected} />
    </>
  )
}
