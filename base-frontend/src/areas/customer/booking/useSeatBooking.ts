import { useEffect, useReducer, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ApiError } from '@/shared/api/ApiError'
import { useAuth } from '@/shared/auth'
import { useCurrentHold, useForgetHold, useHoldSeats, useReleaseSeats, useTripSeatMap } from './api'
import { isHoldEnded } from './bookingLinks'
import { holdErrorMessage, unavailableFrom, withMyHold } from './holds'
import {
  clearPendingSelection,
  readPendingSelection,
  savePendingSelection,
} from './pendingSelection'
import { picking, type Notice, type Picking } from './picking'
import type { SeatHold, TripSeatMap, TripSeatView } from './types'
import { useCountdown } from './useCountdown'

export type SeatBooking =
  | { status: 'loading' }
  /** The trip has no seats on sale here yet. */
  | { status: 'missing' }
  | { status: 'error'; error: unknown; retry: () => void }
  | {
      status: 'ready'
      map: TripSeatMap
      /** tripSeatIds in picking order. */
      selected: string[]
      notice: Notice | null
      /** The last reload failed: the map may be out of date. */
      stale: boolean
      hold: SeatHold | null
      /** The hold's seats wait in this booking for payment: nothing here can change until it ends. */
      pendingBookingId: string | null
      /** Of the hold, or of the time to pay once there is a booking; null without a hold. */
      secondsLeft: number | null
      /** The picked seats are exactly the held ones. */
      holdsSelection: boolean
      canHold: boolean
      holding: boolean
      releasing: boolean
      toggle: (seat: TripSeatView) => void
      holdSelected: () => void
      /** null gives back the whole hold. */
      release: (tripSeatIds: string[] | null) => void
      dismiss: () => void
      signIn: () => void
    }

/**
 * Step 1 of booking: pick seats, hold them for a while, change or give them back. The map and the hold
 * reload on their own; whatever happens to the customer's seats comes out as a notice (U6, G4, G5).
 */
export function useSeatBooking(tripId: string): SeatBooking {
  const { status, user } = useAuth()
  const isCustomer = user?.roles.includes('customer') ?? false
  const navigate = useNavigate()
  const { pathname, search, state } = useLocation()

  const query = useTripSeatMap(tripId)
  const current = useCurrentHold(tripId, isCustomer)
  const holding = useHoldSeats(tripId)
  const releasing = useReleaseSeats(tripId)
  const forgetHold = useForgetHold(tripId)

  const secondsLeft = useCountdown(current.data?.deadline ?? null)
  const expired = secondsLeft !== null && secondsLeft < 0
  const hold = current.data && !expired ? current.data : null

  const paySecondsLeft = useCountdown((hold?.bookingId && hold.payDeadline) || null)

  const [{ selected: picked, notice }, dispatch] = useReducer(picking, tripId, (id): Picking => {
    const selected = readPendingSelection(id)
    // The navigation state outlives a reload, the saved picks do not: the news is told once.
    return {
      selected,
      notice: selected.length && isHoldEnded(state) ? { kind: 'holdEnded' } : null,
    }
  })
  const selected = hold?.bookingId ? hold.seats.map((s) => s.tripSeatId) : picked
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
    // Paid in another tab: the seats left the hold as the customer's own, nobody took them.
    if (seen.hold?.bookingId && !hold) dispatch({ type: 'released', tripSeatIds: null })
    dispatch({
      type: 'sync',
      map: withMyHold(query.data, hold),
      hold,
      firstSeen: hold !== null && hold.holdId !== seen.hold?.holdId,
    })
  }

  if (query.isPending) return { status: 'loading' }
  // Only a first load that fails replaces the map; a failed background refresh keeps the last map.
  if (!query.data) {
    return query.error instanceof ApiError && query.error.status === 404
      ? { status: 'missing' }
      : { status: 'error', error: query.error, retry: () => void query.refetch() }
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

  function release(tripSeatIds: string[] | null) {
    if (!hold) return
    releasing.mutate(
      { holdId: hold.holdId, tripSeatIds: tripSeatIds ?? undefined },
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

  return {
    status: 'ready',
    map,
    selected,
    notice,
    stale: query.isError,
    hold,
    pendingBookingId: hold?.bookingId ?? null,
    secondsLeft: hold && (paySecondsLeft ?? secondsLeft),
    holdsSelection,
    canHold:
      !holdsSelection &&
      map.onSale &&
      selected.length > 0 &&
      status !== 'loading' &&
      !releasing.isPending,
    holding: holding.isPending,
    releasing: releasing.isPending,
    toggle: (seat) => dispatch({ type: 'toggle', seat, max: map.maxSeatsPerBooking }),
    holdSelected,
    release,
    dismiss: () => dispatch({ type: 'dismiss' }),
    signIn,
  }
}
