/**
 * Where a popup should roll out: below when it fits there, otherwise towards the roomier side.
 * `gap` is the space between the trigger and the panel.
 */
export function chooseSide(
  space: { above: number; below: number },
  panelHeight: number,
  gap = 8,
): 'above' | 'below' {
  if (space.below >= panelHeight + gap) return 'below'
  return space.above > space.below ? 'above' : 'below'
}
