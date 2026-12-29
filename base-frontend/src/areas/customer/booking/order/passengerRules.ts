import type { StopPoint, TripDetail } from '@/areas/customer/trips/types'
import { fullNameError, phoneError } from '@/shared/lib/personRules'

export type PassengerInput = { fullName: string; phone: string }
export type PassengerErrors = { fullName?: string; phone?: string }

/** People write phone numbers with spaces, dots, dashes or +84; the server wants digits starting with 0. */
export function cleanPhone(value: string): string {
  return value.replace(/[\s.-]/g, '').replace(/^\+84/, '0')
}

/** 0901234567 → "0901 234 567" */
export function formatPhone(value: string): string {
  return cleanPhone(value).replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3')
}

export function passengerErrors(
  passenger: PassengerInput,
  { phoneRequired }: { phoneRequired: boolean },
): PassengerErrors {
  const errors: PassengerErrors = {}
  const fullName = fullNameError(passenger.fullName)
  if (fullName) errors.fullName = fullName
  const phone = cleanPhone(passenger.phone)
  const wrongPhone = !phone && phoneRequired ? 'Vui lòng nhập số điện thoại.' : phoneError(phone)
  if (wrongPhone) errors.phone = wrongPhone
  return errors
}

export type StopChoices = {
  pickups: StopPoint[]
  dropoffs: StopPoint[]
  pickupStopId: string
  dropoffStopId: string
}

const time = (stop: StopPoint) => Date.parse(stop.time)

/** What can be picked, and the picks themselves: a drop-off always comes after the pickup. */
export function stopChoices(
  { pickupPoints, dropoffPoints }: Pick<TripDetail, 'pickupPoints' | 'dropoffPoints'>,
  pickupStopId: string,
  dropoffStopId: string,
): StopChoices {
  const lastDropoff = Math.max(...dropoffPoints.map(time))
  const pickups = pickupPoints.filter((stop) => time(stop) < lastDropoff)
  const pickup = pickups.find((stop) => stop.stopId === pickupStopId) ?? pickups[0]
  const dropoffs = pickup ? dropoffPoints.filter((stop) => time(stop) > time(pickup)) : []
  const dropoff = dropoffs.find((stop) => stop.stopId === dropoffStopId) ?? dropoffs[0]
  return {
    pickups,
    dropoffs,
    pickupStopId: pickup?.stopId ?? '',
    dropoffStopId: dropoff?.stopId ?? '',
  }
}
