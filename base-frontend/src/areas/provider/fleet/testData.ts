import type { SeatClass, SeatLayout, SeatLayoutTemplate, Vehicle, VehicleType } from './types'

export const LAYOUT_ID = '00000000-0000-0000-0000-00000000f101'
export const VEHICLE_ID = '00000000-0000-0000-0000-000000008101'

export const seatClasses: SeatClass[] = [
  { seatClassId: '00000000-0000-0000-0000-00000000e101', name: 'Thường', amenities: ['Nước uống'] },
  { seatClassId: '00000000-0000-0000-0000-00000000e102', name: 'VIP', amenities: ['Wifi', 'Chăn'] },
]

export const vehicleTypes: VehicleType[] = [
  {
    vehicleTypeId: '00000000-0000-0000-0000-000000009101',
    name: 'Limousine 9 chỗ',
    category: 'LIMOUSINE',
  },
]

export const templates: SeatLayoutTemplate[] = [
  { code: 'LIMOUSINE_9', name: 'Limousine 9 chỗ', decks: 1, rows: 3, cols: 3, seatCount: 9 },
  { code: 'SEATER_28', name: 'Ghế ngồi 28 chỗ', decks: 1, rows: 7, cols: 4, seatCount: 28 },
  {
    code: 'SLEEPER_36',
    name: 'Giường nằm 2 tầng 36 chỗ',
    decks: 2,
    rows: 6,
    cols: 3,
    seatCount: 36,
  },
]

/** Two decks x 1 row x 2 columns: A01, A02 (Thường) and B01, B02 (VIP). */
export function layout(overrides: Partial<SeatLayout> = {}): SeatLayout {
  const [standard, vip] = seatClasses
  return {
    layoutId: LAYOUT_ID,
    name: 'Giường nằm mini',
    seatCount: 4,
    inUse: false,
    seats: [
      {
        seatCode: 'A01',
        deck: 1,
        rowNo: 1,
        colNo: 1,
        seatClassId: standard.seatClassId,
        seatClassName: 'Thường',
      },
      {
        seatCode: 'A02',
        deck: 1,
        rowNo: 1,
        colNo: 2,
        seatClassId: standard.seatClassId,
        seatClassName: 'Thường',
      },
      {
        seatCode: 'B01',
        deck: 2,
        rowNo: 1,
        colNo: 1,
        seatClassId: vip.seatClassId,
        seatClassName: 'VIP',
      },
      {
        seatCode: 'B02',
        deck: 2,
        rowNo: 1,
        colNo: 2,
        seatClassId: vip.seatClassId,
        seatClassName: 'VIP',
      },
    ],
    ...overrides,
  }
}

export const layoutSummary = {
  layoutId: LAYOUT_ID,
  name: 'Giường nằm mini',
  seatCount: 4,
  decks: 2,
  rows: 1,
  cols: 2,
  seatClassNames: ['Thường', 'VIP'],
}

export function vehicle(overrides: Partial<Vehicle> = {}): Vehicle {
  return {
    vehicleId: VEHICLE_ID,
    plate: '29F-123.45',
    status: 'ACTIVE',
    inUse: false,
    vehicleType: vehicleTypes[0],
    layout: layoutSummary,
    ...overrides,
  }
}
