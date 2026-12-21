export type DriverStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export type AdminDriverSummary = {
  driverId: string
  fullName: string
  phone: string
  status: DriverStatus
  plateNumber: string
  vehicleTypeCode: string
  submittedAt: string
}

export type AdminDriverDetail = {
  driverId: string
  fullName: string
  phone: string
  licenseNumber: string
  status: DriverStatus
  rejectionReason: string | null
  availability: 'OFFLINE' | 'AVAILABLE' | 'ON_RIDE'
  submittedAt: string
  reviewedAt: string | null
  vehicle: {
    plateNumber: string
    makeModel: string
    color: string
    vehicleTypeCode: string
    vehicleTypeName: string
  }
  /** The profile version the admin is looking at; approvals and rejections must name it. */
  version: number
}

export type FareRule = {
  version: number
  baseFare: number
  pricePerKm: number
  pricePerMinute: number
  minimumFare: number
  effectiveFrom: string
  createdBy: string | null
}

export type TaxiVehicleType = {
  code: string
  name: string
  seatCount: number
  currentFare: FareRule
}

export type NewFareRule = Pick<
  FareRule,
  'baseFare' | 'pricePerKm' | 'pricePerMinute' | 'minimumFare'
>

export type Page<T> = {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  first: boolean
  last: boolean
}

export const STATUS_LABEL: Record<DriverStatus, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Bị từ chối',
}
