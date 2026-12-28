import { Alert, Center, Loader, Stack } from '@mantine/core'
import { getErrorMessage } from '@/shared/api/ApiError'
import { EmptyState, ErrorFallback } from '@/shared/ui'
import { CustomerSeatMap } from './CustomerSeatMap'
import { ReleaseSeatsPopup } from './ReleaseSeatsPopup'
import { SeatNotice } from './SeatNotice'
import { SeatSelectionBar } from './SeatSelectionBar'
import { useSeatBooking } from './useSeatBooking'

/** Step 1 of booking on screen: the seat map with what happened to the seats, and the bar below. */
export function TripSeatSection({ tripId }: { tripId: string }) {
  const booking = useSeatBooking(tripId)

  if (booking.status === 'loading') {
    return (
      <Center py="xl">
        <Loader aria-label="Đang tải sơ đồ ghế" />
      </Center>
    )
  }
  if (booking.status === 'missing') {
    return (
      <EmptyState
        title="Chuyến này chưa mở chọn ghế"
        description="Nhà xe chưa mở bán vé cho chuyến này trên nền tảng."
      />
    )
  }
  if (booking.status === 'error') {
    return <ErrorFallback message={getErrorMessage(booking.error)} onRetry={booking.retry} />
  }

  const { map, selected, notice, hold, holding, releasing } = booking

  const message = !map.onSale ? (
    <Alert color="gray" variant="light">
      Chuyến đã ngừng bán vé.{hold && ' Các ghế bạn đang giữ vẫn còn hiệu lực.'}
    </Alert>
  ) : notice ? (
    <SeatNotice notice={notice} onClose={booking.dismiss} onSignIn={booking.signIn} />
  ) : null

  return (
    <>
      <CustomerSeatMap
        seats={map.seats}
        selected={selected}
        onToggle={booking.toggle}
        disabled={!map.onSale}
        locked={holding}
        notice={
          booking.stale || message ? (
            <Stack gap="xs">
              {booking.stale && (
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
        secondsLeft={booking.secondsLeft}
        next={{
          // Day 8 opens step 2 ("Đón/trả") for the seats being held.
          label: booking.holdsSelection ? 'Tiếp tục (sắp có)' : hold ? 'Giữ lại' : 'Tiếp tục',
          disabled: !booking.canHold,
          loading: holding,
          onClick: booking.holdSelected,
        }}
        release={
          hold && (
            <ReleaseSeatsPopup
              seats={hold.seats}
              busy={releasing || holding}
              onRelease={booking.release}
            />
          )
        }
      />
    </>
  )
}
