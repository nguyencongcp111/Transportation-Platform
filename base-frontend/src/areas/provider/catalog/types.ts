export type ResourceStatus = 'ACTIVE' | 'INACTIVE'

export type Stop = { stopId: string; name: string; ward: string | null; province: string | null }

export type RouteStop = {
  stopId: string
  name: string
  ward: string | null
  province: string | null
  stopSeq: number
  offsetMin: number
  pickup: boolean
  dropoff: boolean
}

export type Route = {
  routeId: string
  name: string
  status: ResourceStatus
  /** A trip of this route is on sale: its stop list is locked (plan C5). */
  inUse: boolean
  stops: RouteStop[]
}

export type RouteSummary = {
  routeId: string
  name: string
  status: ResourceStatus
  stopCount: number
  firstStopName: string | null
  lastStopName: string | null
  /** "address, ward, province", without the parts the stop lacks. */
  firstStopAddress: string | null
  lastStopAddress: string | null
}

export type RouteStopInput = {
  stopId: string
  offsetMin: number
  pickup: boolean
  dropoff: boolean
}

export type RouteInput = { name: string; stops: RouteStopInput[] }

export const STATUS_LABEL: Record<ResourceStatus, string> = {
  ACTIVE: 'Đang dùng',
  INACTIVE: 'Ngừng dùng',
}
