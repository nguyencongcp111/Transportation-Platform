import type { DriverProfile } from './types'

export type Field =
  'fullName' | 'phone' | 'licenseNumber' | 'plateNumber' | 'makeModel' | 'color' | 'vehicleTypeCode'
export type Values = Record<Field, string>

/** Form values from the submitted profile, or the signed-in user's name and phone for a new one. */
export function initialValues(
  profile: DriverProfile | null,
  fallback: { fullName: string; phone: string },
): Values {
  return {
    fullName: profile?.fullName ?? fallback.fullName,
    phone: profile?.phone ?? fallback.phone,
    licenseNumber: profile?.licenseNumber ?? '',
    plateNumber: profile?.vehicle.plateNumber ?? '',
    makeModel: profile?.vehicle.makeModel ?? '',
    color: profile?.vehicle.color ?? '',
    vehicleTypeCode: profile?.vehicle.vehicleTypeCode ?? '',
  }
}
