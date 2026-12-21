import type { AdminDriverDetail, AdminDriverSummary, FareRule, TaxiVehicleType } from './types'

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export const problemJson = (status: number, code: string) =>
  new Response(JSON.stringify({ status, title: 'Error', detail: code, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })

export const page = <T>(content: T[], last = true) => ({
  content,
  page: 0,
  size: 20,
  totalElements: content.length,
  totalPages: 1,
  first: true,
  last,
})

export const DRIVER_ID = '00000000-0000-0000-0000-0000000000f1'

export function summary(overrides: Partial<AdminDriverSummary> = {}): AdminDriverSummary {
  return {
    driverId: DRIVER_ID,
    fullName: 'Nguyễn Văn Tài',
    phone: '0901234567',
    status: 'PENDING',
    plateNumber: '30A-123.45',
    vehicleTypeCode: 'TAXI_4',
    submittedAt: '2026-12-16T03:00:00Z',
    ...overrides,
  }
}

export function detail(overrides: Partial<AdminDriverDetail> = {}): AdminDriverDetail {
  return {
    driverId: DRIVER_ID,
    fullName: 'Nguyễn Văn Tài',
    phone: '0901234567',
    licenseNumber: 'GPLX-0001',
    status: 'PENDING',
    rejectionReason: null,
    availability: 'OFFLINE',
    submittedAt: '2026-12-16T03:00:00Z',
    reviewedAt: null,
    vehicle: {
      plateNumber: '30A-123.45',
      makeModel: 'Toyota Vios',
      color: 'Trắng',
      vehicleTypeCode: 'TAXI_4',
      vehicleTypeName: 'Taxi 4 chỗ',
    },
    version: 3,
    ...overrides,
  }
}

export const fare = (version: number, overrides: Partial<FareRule> = {}): FareRule => ({
  version,
  baseFare: 12000,
  pricePerKm: 11000,
  pricePerMinute: 500,
  minimumFare: 25000,
  effectiveFrom: '2026-01-01T00:00:00Z',
  createdBy: null,
  ...overrides,
})

export const vehicleTypes: TaxiVehicleType[] = [
  { code: 'TAXI_4', name: 'Taxi 4 chỗ', seatCount: 4, currentFare: fare(1) },
  {
    code: 'TAXI_7',
    name: 'Taxi 7 chỗ',
    seatCount: 7,
    currentFare: fare(1, {
      baseFare: 15000,
      pricePerKm: 14000,
      pricePerMinute: 600,
      minimumFare: 30000,
    }),
  },
]
