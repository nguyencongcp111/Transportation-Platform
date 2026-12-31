import { useMutation, useQuery } from '@tanstack/react-query'
import { IconCheck, IconChevronDown, IconFlask2 } from '@tabler/icons-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { formatCountdown } from '@/areas/customer/booking/holds'
import { useCountdown } from '@/areas/customer/booking/useCountdown'
import { ApiError, getErrorMessage, isNotFound } from '@/shared/api/ApiError'
import { apiFetch } from '@/shared/api/client'
import { formatVnd } from '@/shared/lib/format'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { FullPageLoader } from '@/shared/ui'
import classes from './BankSimulatorPage.module.css'

type Result = 'SUCCEEDED' | 'FAILED' | 'EXPIRED'

type SimulatedPayment = {
  gatewayTransactionRef: string
  amount: number
  description: string
  status: 'PENDING' | Result
  remainingSeconds: number
}

type Decision = { result: Result; delaySeconds: number; duplicateCallbacks: number }

const RESULTS: { result: Result; label: string }[] = [
  { result: 'SUCCEEDED', label: 'Thanh toán thành công' },
  { result: 'FAILED', label: 'Thanh toán thất bại' },
  { result: 'EXPIRED', label: 'Để giao dịch hết hạn' },
]
const DELAYS = [
  [0, 'Ngay'],
  [120, 'Sau 2 phút'],
  [600, 'Sau 10 phút'],
] as const
const DUPLICATES = [
  [0, 'Không'],
  [1, '1 lần'],
  [2, '2 lần'],
] as const

const DECIDED = 'Giao dịch này đã có kết quả.'
const TOO_LATE = 'Giao dịch đã quá hạn.'
const REFUSALS: Record<string, string> = {
  PAYMENT_ALREADY_DECIDED: DECIDED,
  PAYMENT_DEADLINE_PASSED: TOO_LATE,
}
const refusalOf = (error: unknown) =>
  error instanceof ApiError && error.code ? REFUSALS[error.code] : undefined

const handledByPage = { errorHandledByPage: true }

/**
 * Plays the customer's bank for the payment simulator. It looks like no real bank and like no page of this
 * site on purpose, and needs no sign-in: people get here from a QR code.
 */
export function BankSimulatorPage() {
  usePageTitle('Ngân hàng mô phỏng')
  const { ref = '' } = useParams()
  const path = `/simulator/payments/${encodeURIComponent(ref)}`
  const query = useQuery({
    queryKey: ['simulator', 'payment', ref],
    queryFn: async () => {
      const payment = await apiFetch<SimulatedPayment>(path)
      return { ...payment, deadline: performance.now() + payment.remainingSeconds * 1_000 }
    },
    meta: handledByPage,
  })

  if (query.isPending) return <FullPageLoader />
  return (
    <main className={classes.page}>
      <div className={classes.card}>
        <p className={classes.notice}>
          <IconFlask2 size={20} stroke={1.8} aria-hidden /> Mô phỏng, không trừ tiền thật
        </p>
        <div className={classes.body}>
          {query.data ? (
            <Payment payment={query.data} path={path} />
          ) : isNotFound(query.error) ? (
            <>
              <h1>Không tìm thấy giao dịch</h1>
              <p>Mã giao dịch không đúng, hoặc ngân hàng mô phỏng vừa khởi động lại.</p>
            </>
          ) : (
            <>
              <h1>Ngân hàng mô phỏng</h1>
              <p role="alert">{getErrorMessage(query.error)}</p>
              <button type="button" onClick={() => void query.refetch()}>
                Thử lại
              </button>
            </>
          )}
        </div>
      </div>
    </main>
  )
}

function Payment({
  payment,
  path,
}: {
  payment: SimulatedPayment & { deadline: number }
  path: string
}) {
  const [delaySeconds, setDelaySeconds] = useState(0)
  const [duplicateCallbacks, setDuplicateCallbacks] = useState(0)
  const secondsLeft = useCountdown(payment.deadline) ?? 0
  const sending = useMutation({
    mutationFn: (body: Decision) => apiFetch<void>(`${path}/result`, { method: 'POST', body }),
    meta: handledByPage,
  })

  const refused =
    refusalOf(sending.error) ??
    (payment.status !== 'PENDING' ? DECIDED : secondsLeft <= 0 ? TOO_LATE : undefined)

  return (
    <>
      <h1>Ngân hàng mô phỏng</h1>
      <dl className={classes.facts}>
        <div className={classes.amount}>
          <dt>Số tiền</dt>
          <dd>{formatVnd(payment.amount)}</dd>
        </div>
        <div>
          <dt>Nội dung</dt>
          <dd>{payment.description}</dd>
        </div>
        <div>
          <dt>Mã giao dịch</dt>
          <dd>{payment.gatewayTransactionRef}</dd>
        </div>
        {!sending.isSuccess && !refused && (
          <div>
            <dt>Còn lại</dt>
            <dd role="timer">{formatCountdown(secondsLeft)}</dd>
          </div>
        )}
      </dl>
      {sending.isSuccess ? (
        <p role="status" className={classes.outcome}>
          <IconCheck size={20} stroke={2} aria-hidden />
          Đã gửi kết quả. Bạn có thể quay lại trang thanh toán.
        </p>
      ) : refused ? (
        <p role="status" className={classes.outcome}>
          {refused}
        </p>
      ) : (
        <>
          {sending.isError && (
            <p role="alert" className={classes.outcome}>
              Chưa gửi được kết quả. {getErrorMessage(sending.error)}
            </p>
          )}
          <div className={classes.results}>
            {RESULTS.map(({ result, label }) => (
              <button
                key={result}
                type="button"
                disabled={sending.isPending}
                onClick={() => sending.mutate({ result, delaySeconds, duplicateCallbacks })}
              >
                {label}
              </button>
            ))}
          </div>
          <details className={classes.more}>
            <summary>
              Tình huống khác <IconChevronDown size={18} stroke={1.8} aria-hidden />
            </summary>
            <Choice
              label="Gửi kết quả"
              options={DELAYS}
              value={delaySeconds}
              onChange={setDelaySeconds}
            />
            <Choice
              label="Gửi lặp thêm"
              options={DUPLICATES}
              value={duplicateCallbacks}
              onChange={setDuplicateCallbacks}
            />
          </details>
        </>
      )}
    </>
  )
}

function Choice({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly (readonly [number, string])[]
  value: number
  onChange: (value: number) => void
}) {
  return (
    <fieldset className={classes.choice}>
      <legend>{label}</legend>
      {options.map(([option, text]) => (
        <label key={option}>
          <input
            type="radio"
            name={label}
            checked={option === value}
            onChange={() => onChange(option)}
          />
          {text}
        </label>
      ))}
    </fieldset>
  )
}
