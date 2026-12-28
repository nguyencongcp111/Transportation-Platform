import { Alert, Center, Loader, Stack } from '@mantine/core'
import { useEffect, useReducer, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ApiError, getErrorMessage } from '@/shared/api/ApiError'
import { useAuth } from '@/shared/auth'
import { EmptyState, ErrorFallback } from '@/shared/ui'
import { useCurrentHold, useForgetHold, useHoldSeats, useReleaseSeats, useTripSeatMap } from './api'
import { CustomerSeatMap } from './CustomerSeatMap'
import { holdErrorMessage, unavailableFrom, withMyHold } from './holds'
import {
  clearPendingSelection,
  readPendingSelection,
  savePendingSelection,
} from './pendingSelection'
import { picking } from './picking'
import { ReleaseSeatsPopup } from './ReleaseSeatsPopup'
import { SeatNotice } from './SeatNotice'
import { SeatSelectionBar } from './SeatSelectionBar'
import type { SeatHold, TripSeatMap } from './types'
import { useCountdown } from './useCountdown'

/**
 * Step 1 of booking: pick seats, hold them for a while, change or give them back. The map and the hold
 * reload on their own; whatever happens to the customer's seats is said on the map (U6, G4, G5).
 */
export function TripSeatSection({ tripId }: { tripId: string }) {
  const { status, user } = useAuth()
  const isCustomer = user?.roles.includes('customer') ?? false
  const navigate = useNavigate()
  const { pathname, search } = useLocation()

  const query = useTripSeatMap(tripId)
  const current = useCurrentHold(tripId, isCustomer)
  const holding = useHoldSeats(tripId)
  const releasing = useReleaseSeats(tripId)
  const forgetHold = useForgetHold(tripId)

  const secondsLeft = useCountdown(current.data?.deadline ?? null)
  const expired = secondsLeft !== null && secondsLeft < 0
  const hold = current.data && !expired ? current.data : null

  const [{ selected, notice }, dispatch] = useReducer(picking, tripId, (id) => ({
    selected: readPendingSelection(id),
    notice: null,
  }))
  const [seen, setSeen] = useState<{ map?: TripSeatMap; hold: SeatHold | null }>({ hold: null })
  const [endedHoldId, setEndedHoldId] = useState<string | null>(null)

  useEffect(() => clearPendingSelection(tripId), [tripId])

  if (expired && current.data && current.data.holdId !== endedHoldId) {
    setEndedHoldId(current.data.holdId)
    dispatch({ type: 'expired' })
  }
  useEffect(() => {
    if (expired) void forgetHold()
  }, [expired, forgetHold])

  if (status === 'anonymous' && seen.hold) {
    setSeen({ map: seen.map, hold: null })
    dispatch({ type: 'signedOut' })
  }

  // The map says HELD without saying by whom, and it comes separately from the hold. Only judge the picks
  // when both answers are in and nothing is changing; otherwise the customer's own seats could look taken
  // by someone else. Until then the last map stays on screen.
  const holdKnown =
    status !== 'loading' &&
    !query.isFetching &&
    !current.isFetching &&
    !holding.isPending &&
    !releasing.isPending
  // Each new answer from the server is checked against the selection while rendering, not in an effect.
  if (query.data && holdKnown && (query.data !== seen.map || hold !== seen.hold)) {
    setSeen({ map: query.data, hold })
    dispatch({
      type: 'sync',
      map: withMyHold(query.data, hold),
      hold,
      firstSeen: hold !== null && hold.holdId !== seen.hold?.holdId,
    })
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

  const map = withMyHold(holdKnown ? query.data : (seen.map ?? query.data), hold)

  function signIn() {
    const codes = selected.flatMap((id) => {
      const seat = map.seats.find((s) => s.tripSeatId === id)
      return seat ? [seat.seatCode] : []
    })
    savePendingSelection(tripId, selected, codes)
    void navigate(`/login?redirectTo=${encodeURIComponent(pathname + search)}`)
  }

  function holdSelected() {
    if (!user) return signIn()
    if (!isCustomer) {
      return dispatch({
        type: 'failed',
        text: 'Hãy đăng nhập bằng tài khoản khách hàng để giữ chỗ.',
      })
    }
    holding.mutate(selected, {
      onSuccess: () => dispatch({ type: 'dismiss' }),
      onError: (error) => {
        const taken = unavailableFrom(error).map(({ tripSeatId, seatCode }) => ({
          tripSeatId,
          seatCode:
            seatCode ?? map.seats.find((s) => s.tripSeatId === tripSeatId)?.seatCode ?? 'đã chọn',
        }))
        if (taken.length) dispatch({ type: 'taken', seats: taken })
        else
          dispatch({
            type: 'failed',
            text: `Chưa giữ được chỗ. ${holdErrorMessage(error)}`,
          })
      },
    })
  }

  function release(holdId: string, tripSeatIds: string[] | null) {
    releasing.mutate(
      { holdId, tripSeatIds: tripSeatIds ?? undefined },
      {
        onSuccess: () => dispatch({ type: 'released', tripSeatIds }),
        onError: (error) => {
          // The hold ended or lost these seats meanwhile (another tab): its reload shows what is left.
          if (error instanceof ApiError && [404, 409, 422].includes(error.status)) return
          dispatch({ type: 'failed', text: `Chưa bỏ được ghế. ${holdErrorMessage(error)}` })
        },
      },
    )
  }

  const holdsSelection =
    hold !== null &&
    hold.seats.length === selected.length &&
    hold.seats.every((s) => selected.includes(s.tripSeatId))

  const message = !map.onSale ? (
    <Alert color="gray" variant="light">
      Chuyến đã ngừng bán vé.{hold && ' Các ghế bạn đang giữ vẫn còn hiệu lực.'}
    </Alert>
  ) : notice ? (
    <SeatNotice notice={notice} onClose={() => dispatch({ type: 'dismiss' })} onSignIn={signIn} />
  ) : null

  return (
    <>
      <CustomerSeatMap
        seats={map.seats}
        selected={selected}
        onToggle={(seat) => dispatch({ type: 'toggle', seat, max: map.maxSeatsPerBooking })}
        disabled={!map.onSale}
        locked={holding.isPending}
        notice={
          query.isError || message ? (
            <Stack gap="xs">
              {query.isError && (
                <Alert color="orange" variant="light">
                  Không cập nhật được tình trạng ghế, đang thử lại…
                </Alert>
              )}
              {message}
            </Stack>
          ) : null
        }
      />
      <SeatSelectionBar
        seats={map.seats}
        selected={selected}
        secondsLeft={hold && secondsLeft}
        next={{
          // Day 8 opens step 2 ("Đón/trả") for the seats being held.
          label: holdsSelection ? 'Tiếp tục (sắp có)' : hold ? 'Giữ lại' : 'Tiếp tục',
          disabled:
            holdsSelection ||
            !map.onSale ||
            !selected.length ||
            status === 'loading' ||
            releasing.isPending,
          loading: holding.isPending,
          onClick: holdSelected,
        }}
        release={
          hold && (
            <ReleaseSeatsPopup
              seats={hold.seats}
              busy={releasing.isPending || holding.isPending}
              onRelease={(tripSeatIds) => release(hold.holdId, tripSeatIds)}
            />
          )
        }
      />
    </>
  )
}
