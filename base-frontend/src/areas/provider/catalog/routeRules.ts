import type { RouteStopInput } from './types'

/** Mirrors transport-service RouteStopRules (plan C4); returns a message per stop index. */
export function routeStopErrors(stops: RouteStopInput[]): {
  list?: string
  byIndex: Record<number, string>
} {
  const byIndex: Record<number, string> = {}
  if (stops.length < 2) return { list: 'Tuyến cần ít nhất 2 điểm dừng.', byIndex }
  if (stops.length > 30) return { list: 'Tuyến có tối đa 30 điểm dừng.', byIndex }
  const last = stops.length - 1
  stops.forEach((stop, i) => {
    const problems: string[] = []
    if (stops.findIndex((s) => s.stopId === stop.stopId) !== i) problems.push('Điểm dừng bị trùng.')
    if (!Number.isInteger(stop.offsetMin) || stop.offsetMin < 0 || stop.offsetMin > 4320)
      problems.push('Số phút từ 0 đến 4320.')
    else if (i === 0 && stop.offsetMin !== 0) problems.push('Điểm đầu ở phút 0.')
    else if (i > 0 && stop.offsetMin <= stops[i - 1].offsetMin)
      problems.push('Số phút phải lớn hơn điểm trước.')
    if (i === 0 && !stop.pickup) problems.push('Điểm đầu phải đón khách.')
    if (i === last && !stop.dropoff) problems.push('Điểm cuối phải trả khách.')
    if (i > 0 && i < last && !stop.pickup && !stop.dropoff) problems.push('Chọn đón hoặc trả.')
    if (problems.length) byIndex[i] = problems.join(' ')
  })
  return { byIndex }
}
