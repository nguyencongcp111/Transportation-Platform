import { Card, createTheme, Modal } from '@mantine/core'

// The shared Design System lives here: tokens and component defaults.
// Areas import components straight from @mantine/core; do not wrap them 1-1.
const fontFamily =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

export const theme = createTheme({
  primaryColor: 'blue',
  defaultRadius: 'md',
  fontFamily,
  headings: { fontFamily },
  components: {
    Card: Card.extend({ defaultProps: { withBorder: true, padding: 'lg' } }),
    Modal: Modal.extend({ defaultProps: { centered: true } }),
  },
})
