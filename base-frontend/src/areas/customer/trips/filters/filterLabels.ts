import { formatNumber, formatVnd } from '@/shared/lib/format'

/** The price filter in as few words as fit a pill; without limits, the filter's own name. */
export function priceLabel(min: number | null, max: number | null): string {
  if (min !== null && max !== null) return `${formatNumber(min)} – ${formatVnd(max)}`
  if (min !== null) return `Từ ${formatVnd(min)}`
  if (max !== null) return `Đến ${formatVnd(max)}`
  return 'Giá'
}
