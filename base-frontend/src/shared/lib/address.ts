/** "P. Hoàng Mai, Hà Nội"; stops created before wards existed only have a province. */
export const placeOf = (stop: { ward: string | null; province: string | null }): string =>
  [stop.ward, stop.province].filter(Boolean).join(', ')
