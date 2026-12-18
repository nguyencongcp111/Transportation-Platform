import type { DriverProfile, VehicleType } from './types'

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export const problemJson = (status: number, code: string, extra: Record<string, unknown> = {}) =>
  new Response(JSON.stringify({ status, title: 'Error', detail: code, code, ...extra }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })

export const vehicleTypes: VehicleType[] = [
  { code: 'TAXI_4', name: 'Taxi 4 chỗ', seatCount: 4 },
  { code: 'TAXI_7', name: 'Taxi 7 chỗ', seatCount: 7 },
]

export function driverProfile(overrides: Partial<DriverProfile> = {}): DriverProfile {
  return {
    driverId: '00000000-0000-0000-0000-0000000000f1',
    fullName: 'Nguyễn Văn An',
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
    ...overrides,
  }
}
