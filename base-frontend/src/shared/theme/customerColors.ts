/**
 * Colours of the customer area and the sign-in pages. The theme turns each into `--tp-c-<name>`; the CSS there
 * uses those variables only. customerColors.test.ts guards the contrast of every pair in use.
 */
export const customerColors = {
  text: '#241416',
  muted: '#5E4A4D',
  placeholder: '#75666A',
  /** Edges that only separate: cards, dividers. */
  line: '#E3D3D5',
  /** Edges of something to use: inputs, outlined buttons, filter pills, held seats. */
  control: '#8F7A7D',
  brand: '#B3141F',
  brandDark: '#8B0F1A',
  brandPale: '#FBE9EA',
  error: '#C2200F',
  held: '#ECE8E8',
  heldText: '#544B4C',
  sold: '#544B4C',
  closedText: '#75666A',
  /** Something to notice: a limousine, seats that were lost, time running out. */
  amber: '#7A4B00',
  amberPale: '#FFF1D6',
  /** Something good: the cheapest or fastest trip. */
  green: '#1B6B33',
  greenPale: '#E3F5E7',
  /** The simulated bank: neither this site's red nor any real bank's look. */
  bankInk: '#30353C',
  bankEdge: '#868D96',
  bankGround: '#EEEFF3',
  white: '#FFFFFF',
} as const

export type CustomerColor = keyof typeof customerColors

/** brandDark → --tp-c-brand-dark */
export const customerColorVariables = Object.fromEntries(
  Object.entries(customerColors).map(([name, value]) => [
    `--tp-c-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`,
    value,
  ]),
)
