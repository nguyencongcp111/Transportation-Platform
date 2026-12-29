import { Button, QRCode, Skeleton } from '@mantine/core'
import type { ReactNode } from 'react'
import { formatVnd } from '@/shared/lib/format'
import { ApiError } from '@/shared/api/ApiError'
import { TimeLeft } from '@/areas/customer/booking/TimeLeft'
import { bookingErrorMessage } from './bookingErrors'
import { STAGE_TITLE, type BookingStage } from './bookingStage'
import classes from './BookingPanel.module.css'
import type { Booking } from './types'

type Props = {
  booking: Booking
  stage: Exclude<BookingStage, 'confirmed' | 'expired' | 'cancelled'>
  secondsLeft: number
  /** Why the last attempt could not start. */
  error: unknown
  onRetry: () => void
}

/** While the booking waits for its money. */
export function PaymentPanel({ booking, stage, secondsLeft, error, onRetry }: Props) {
  const clock = <TimeLeft label="Còn lại" secondsLeft={secondsLeft} />

  if (stage === 'late') {
    return (
      <Panel title={STAGE_TITLE.late}>
        <p className={classes.hint}>
          Nếu bạn vừa trả tiền, trang này sẽ tự cập nhật khi ngân hàng báo kết quả.
        </p>
      </Panel>
    )
  }

  if (stage === 'failed' || stage === 'unreachable') {
    const known = error instanceof ApiError && error.code === 'PAYMENT_GATEWAY_UNAVAILABLE'
    return (
      <Panel title={STAGE_TITLE[stage]}>
        <p className={classes.hint}>
          {stage === 'failed'
            ? 'Ghế của bạn vẫn được giữ. Bạn thử lại được đến khi hết giờ.'
            : 'Ghế của bạn vẫn được giữ. Bạn thử lại sau ít giây nhé.'}
        </p>
        {error !== null && !known && <p className={classes.hint}>{bookingErrorMessage(error)}</p>}
        <div className={classes.actions}>
          {clock}
          <Button onClick={onRetry}>Thử lại</Button>
        </div>
      </Panel>
    )
  }

  const { payment, bookingCode, totalAmount } = booking
  const ready = stage === 'qr' && payment?.qrPayload
  return (
    <Panel title={STAGE_TITLE[stage]}>
      <div className={classes.pay}>
        <div className={classes.qr}>
          {ready ? (
            <QRCode
              role="img"
              aria-label="Mã QR để thanh toán"
              value={ready}
              size={264}
              margin={0}
              color="var(--tp-c-text)"
            />
          ) : (
            <Skeleton h={264} w={264} role="img" aria-label="Đang lấy mã thanh toán" />
          )}
        </div>
        <div className={classes.facts}>
          <dl className={classes.sums}>
            <div>
              <dt>Số tiền</dt>
              <dd className={classes.amount}>{formatVnd(totalAmount)}</dd>
            </div>
            <div>
              <dt>Nội dung</dt>
              <dd>Dat ve {bookingCode}</dd>
            </div>
          </dl>
          <div className={classes.clock}>{clock}</div>
          <div className={classes.open}>
            <Button
              component="a"
              href={`/bank-simulator/${encodeURIComponent(payment?.gatewayTransactionRef ?? '')}`}
              target="_blank"
              rel="noopener"
              data-disabled={!ready || undefined}
              aria-disabled={!ready || undefined}
              onClick={(event) => {
                if (!ready) event.preventDefault()
              }}
            >
              Mở ngân hàng mô phỏng
            </Button>
            <p className={classes.small}>Mô phỏng, không trừ tiền thật.</p>
          </div>
        </div>
      </div>
      <p className={classes.hint}>Đang chờ ngân hàng báo kết quả. Trang tự cập nhật.</p>
    </Panel>
  )
}

const Panel = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className={classes.panel}>
    <h2 className={classes.title}>{title}</h2>
    {children}
  </div>
)
