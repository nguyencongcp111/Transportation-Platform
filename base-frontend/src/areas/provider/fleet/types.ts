import type { ResourceStatus } from '@/areas/provider/catalog/types'

export type VehicleCategory = 'COACH' | 'LIMOUSINE'

export type SeatClass = { seatClassId: string; name: string; amenities: string[] }
export type VehicleType = { vehicleTypeId: string; name: string; category: VehicleCategory }

export type TemplateCode = 'LIMOUSINE_9' | 'SEATER_28' | 'SLEEPER_36'
export type SeatLayoutTemplate = {
  code: TemplateCode
  name: string
  decks: number
  rows: number
  cols: number
  seatCount: number
}

export type Seat = {
  seatCode: string
  deck: number
  rowNo: number
  colNo: number
  seatClassId: string
  seatClassName: string
}

export type SeatLayout = {
  layoutId: string
  name: string
  seatCount: number
  /** A trip using this layout is on sale: seat classes are locked (plan C5). */
  inUse: boolean
  seats: Seat[]
}

export type SeatLayoutSummary = {
  layoutId: string
  name: string
  seatCount: number
  decks: number
  rows: number
  cols: number
  seatClassNames: string[]
}

export type Vehicle = {
  vehicleId: string
  plate: string
  status: ResourceStatus
  inUse: boolean
  vehicleType: VehicleType
  layout: SeatLayoutSummary
}

export type VehicleInput = { plate: string; vehicleTypeId: string; layoutId: string }

export const CATEGORY_LABEL: Record<VehicleCategory, string> = {
  COACH: 'Xe khách',
  LIMOUSINE: 'Limousine',
}

/** "2 tầng · 6 hàng × 3 cột"; a single deck is not worth mentioning. */
export const layoutSize = (layout: Pick<SeatLayoutSummary, 'decks' | 'rows' | 'cols'>) =>
  `${layout.decks > 1 ? `${layout.decks} tầng · ` : ''}${layout.rows} hàng × ${layout.cols} cột`

const PLATE_PATTERN = /^[0-9]{2}[A-Z]{1,2}[0-9]{4,6}$/

/** Mirrors transport-service PlateNumbers (plan C11). */
export const isValidPlate = (value: string) =>
  PLATE_PATTERN.test(
    value
      .trim()
      .toUpperCase()
      .replace(/[\s.-]/g, ''),
  )
