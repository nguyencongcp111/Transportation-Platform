export type DriverStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type DriverAvailability = 'OFFLINE' | 'AVAILABLE' | 'ON_RIDE'

export type DriverVehicle = {
  plateNumber: string
  makeModel: string
  color: string
  vehicleTypeCode: string
  vehicleTypeName: string
}

export type DriverProfile = {
  driverId: string
  fullName: string
  phone: string
  licenseNumber: string
  status: DriverStatus
  rejectionReason: string | null
  availability: DriverAvailability
  submittedAt: string
  reviewedAt: string | null
  vehicle: DriverVehicle
}

export type VehicleType = { code: string; name: string; seatCount: number }

export type DriverProfileInput = {
  fullName: string
  phone: string
  licenseNumber: string
  vehicle: { plateNumber: string; makeModel: string; color: string; vehicleTypeCode: string }
}
