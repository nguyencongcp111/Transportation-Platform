const PERCENT = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

/** Share of each value in the total; everything is 0 when there is nothing yet. */
export function donutShares(values: number[]): { fraction: number; percent: string }[] {
  const total = values.reduce((sum, value) => sum + value, 0)
  return values.map((value) => {
    const fraction = total === 0 ? 0 : value / total
    return { fraction, percent: `${PERCENT.format(fraction * 100)}%` }
  })
}
