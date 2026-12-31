import { TextInput } from '@mantine/core'
import { IconAlertCircle } from '@tabler/icons-react'
import { useId } from 'react'
import type { HeldSeat } from '@/areas/customer/booking/types'
import form from './DetailsForm.module.css'
import classes from './PassengerFields.module.css'
import type { PassengerErrors, PassengerInput } from './passengerRules'

/** Who sits in one seat. The fields are named by seat, so the page can find the first wrong one. */
export function PassengerFields({
  seat,
  value,
  errors,
  phoneRequired,
  autoFill,
  onChange,
}: {
  seat: HeldSeat
  value: PassengerInput
  errors: PassengerErrors
  phoneRequired: boolean
  autoFill: boolean
  onChange: (value: PassengerInput) => void
}) {
  const titleId = useId()
  return (
    <div role="group" aria-labelledby={titleId}>
      <p id={titleId} className={classes.seat}>
        <strong>{seat.seatCode}</strong> <span>{seat.seatClassName}</span>
      </p>
      <div className={form.pair}>
        <TextInput
          label="Họ và tên"
          name={`fullName-${seat.tripSeatId}`}
          autoComplete={autoFill ? 'name' : 'off'}
          classNames={{ input: classes.input }}
          value={value.fullName}
          error={errors.fullName && <Problem text={errors.fullName} />}
          onChange={(e) => onChange({ ...value, fullName: e.currentTarget.value })}
        />
        <TextInput
          label={phoneRequired ? 'Số điện thoại' : 'Số điện thoại (không bắt buộc)'}
          name={`phone-${seat.tripSeatId}`}
          type="tel"
          inputMode="tel"
          autoComplete={autoFill ? 'tel' : 'off'}
          classNames={{ input: classes.input }}
          value={value.phone}
          error={errors.phone && <Problem text={errors.phone} />}
          onChange={(e) => onChange({ ...value, phone: e.currentTarget.value })}
        />
      </div>
    </div>
  )
}

const Problem = ({ text }: { text: string }) => (
  <span className={classes.problem}>
    <IconAlertCircle size={16} stroke={1.8} aria-hidden />
    {text}
  </span>
)
