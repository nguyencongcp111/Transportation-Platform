import {
  Badge,
  Card,
  createTheme,
  Modal,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from '@mantine/core'

// The shared Design System lives here: tokens and component defaults.
// Areas import components straight from @mantine/core; do not wrap them 1-1.
const fontFamily =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

const brand: MantineColorsTuple = [
  '#FBE9EA',
  '#F5CDD0',
  '#EBA3A8',
  '#E0757C',
  '#D64A53',
  '#C92A35',
  '#B3141F',
  '#9C101A',
  '#8B0F1A',
  '#47060C',
]

export const theme = createTheme({
  primaryColor: 'brand',
  primaryShade: 6,
  colors: { brand },
  black: '#241416',
  defaultRadius: 'md',
  fontFamily,
  headings: { fontFamily },
  components: {
    Badge: Badge.extend({
      defaultProps: { variant: 'light' },
      styles: { root: { textTransform: 'none' }, label: { fontWeight: 600 } },
    }),
    Card: Card.extend({ defaultProps: { withBorder: true, padding: 'lg' } }),
    Modal: Modal.extend({ defaultProps: { centered: true } }),
  },
})

/** Secondary text and borders must stay readable on the translucent white panels over the red background. */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    '--mantine-color-dimmed': '#5E4A4D',
    '--mantine-color-default-border': '#E3D3D5',
    '--tp-panel': 'rgba(255, 255, 255, 0.86)',
    '--tp-panel-head': '#F6F1F1',
  },
  dark: {},
})
