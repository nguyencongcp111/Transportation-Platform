import { Button, Modal } from '@mantine/core'
import { useDisclosure, useReducedMotion } from '@mantine/hooks'
import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router'
import { formatDuration, formatTime, formatVnd } from '@/shared/lib/format'
import { usePhone } from '@/shared/lib/usePhone'
import { amenitiesOf, highlights } from './compareTrips'
import classes from './TripComparison.module.css'
import { FROM_RESULTS, tripDetailUrl } from './tripLinks'
import type { TripSearchItem } from './types'

type Props = {
  trips: TripSearchItem[]
  passengers: number | null
  onRemove: (tripId: string) => void
  onClear: () => void
}

type Row = { label: string; cell: (trip: TripSearchItem) => ReactNode }

const nameOf = (trip: TripSearchItem) => `${trip.providerName} ${formatTime(trip.departureTime)}`

/** Bar with the chosen trips and a dialog showing them side by side. */
export function TripComparison({ trips, passengers, onRemove, onClear }: Props) {
  const [opened, { open, close }] = useDisclosure()
  const phone = usePhone()
  const reducedMotion = useReducedMotion()
  if (trips.length === 0) return null
  function remove(tripId: string) {
    if (trips.length <= 2) close() // one trip is not a comparison
    onRemove(tripId)
  }
  const rows = rowsOf(trips)

  return (
    <>
      <div className={classes.bar}>
        <p className={classes.count} aria-live="polite">
          Đã chọn {trips.length} chuyến
        </p>
        <p className={classes.names}>
          {trips.length < 2 ? 'Chọn thêm 1 chuyến nữa để so sánh.' : trips.map(nameOf).join(', ')}
        </p>
        <div className={classes.actions}>
          <Button variant="subtle" onClick={onClear}>
            Bỏ chọn
          </Button>
          <Button disabled={trips.length < 2} onClick={open}>
            So sánh
          </Button>
        </div>
      </div>
      <Modal
        opened={opened}
        onClose={close}
        title="So sánh chuyến"
        size={920}
        fullScreen={phone}
        transitionProps={reducedMotion ? { transition: 'fade' } : undefined}
        classNames={{ header: classes.header, title: classes.title, body: classes.body }}
        closeButtonProps={{ 'aria-label': 'Đóng', size: 44, iconSize: 22 }}
      >
        <div className={classes.scroller}>
          <table
            className={classes.table}
            style={{ '--compared': trips.length } as CSSProperties}
            data-pair={trips.length === 2 || undefined}
          >
            <thead>
              <tr>
                {!phone && <td className={classes.labelColumn} />}
                {trips.map((t) => (
                  <th key={t.tripId} scope="col" className={classes.trip}>
                    {t.providerName}
                    <button
                      type="button"
                      className={classes.remove}
                      aria-label={`Bỏ ${nameOf(t)}`}
                      onClick={() => remove(t.tripId)}
                    >
                      Bỏ
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            {rows.map(({ label, cell }) => (
              <tbody key={label}>
                {/* On a phone the label stands above its row, and stays put when the columns are swiped. */}
                {phone && (
                  <tr className={classes.labelRow}>
                    <th scope="rowgroup" colSpan={trips.length}>
                      <span className={classes.stay}>{label}</span>
                    </th>
                  </tr>
                )}
                <tr>
                  {!phone && <th scope="row">{label}</th>}
                  {trips.map((t) => (
                    <td key={t.tripId}>{cell(t)}</td>
                  ))}
                </tr>
              </tbody>
            ))}
            <tbody>
              <tr>
                {!phone && <td />}
                {trips.map((t) => (
                  <td key={t.tripId}>
                    <Button
                      component={Link}
                      to={tripDetailUrl(t, passengers)}
                      state={FROM_RESULTS}
                      aria-label={`Đặt vé ${nameOf(t)}`}
                    >
                      Đặt vé
                    </Button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Modal>
    </>
  )
}

function rowsOf(trips: TripSearchItem[]): Row[] {
  const { cheapest, fastest } = highlights(trips)
  return [
    {
      label: 'Giờ đi, giờ đến',
      cell: (t) => (
        <strong>
          {formatTime(t.departureTime)} – {formatTime(t.arrivalTime)}
        </strong>
      ),
    },
    {
      label: 'Thời gian đi',
      cell: (t) => (
        <>
          {formatDuration(t.durationMinutes)}
          {fastest.includes(t.tripId) && <span className={classes.best}>Nhanh nhất</span>}
        </>
      ),
    },
    {
      label: 'Giá từ',
      cell: (t) => (
        <>
          <strong>{formatVnd(t.priceFrom)}</strong>
          {cheapest.includes(t.tripId) && <span className={classes.best}>Rẻ nhất</span>}
        </>
      ),
    },
    { label: 'Loại xe', cell: (t) => t.vehicleTypeName },
    {
      label: 'Hạng ghế',
      cell: (t) =>
        t.seatClasses.map((c) => (
          <div key={c.seatClassId}>
            {c.name} {formatVnd(c.price)}
          </div>
        )),
    },
    { label: 'Tiện ích', cell: (t) => amenitiesOf(t).join(', ') || '—' },
    {
      label: 'Ghế trống',
      cell: (t) => (t.availabilityKnown ? (t.availableSeats ?? 0) : 'Chưa rõ'),
    },
  ]
}
