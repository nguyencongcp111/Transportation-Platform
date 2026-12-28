/** "Bến xe Cầu Rào" → "Cầu Rào", where a phone has no room for the full name. */
export const shortStopName = (name: string) => name.replace(/^Bến xe\s+(?=\S)/i, '')
