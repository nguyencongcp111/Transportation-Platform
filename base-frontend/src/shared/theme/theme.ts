import {
  Badge,
  Card,
  createTheme,
  InputWrapper,
  Modal,
  PasswordInput,
  SegmentedControl,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from '@mantine/core'
import { customerColorVariables } from './customerColors'
import segmentedControl from './SegmentedControl.module.css'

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
      styles: {
        root: { textTransform: 'none', flexShrink: 0, minWidth: 'max-content' },
        label: { fontWeight: 600 },
      },
    }),
    InputWrapper: InputWrapper.extend({
      styles: {
        label: { fontSize: 'var(--tp-label-size, 13px)', fontWeight: 600, marginBottom: 4 },
      },
    }),
    PasswordInput: PasswordInput.extend({
      defaultProps: { visibilityToggleButtonProps: { 'aria-label': 'Hiện hoặc ẩn mật khẩu' } },
    }),
    SegmentedControl: SegmentedControl.extend({
      defaultProps: { bg: 'var(--tp-panel-head)' },
      classNames: { label: segmentedControl.label },
    }),
    Card: Card.extend({ defaultProps: { withBorder: true, padding: 'lg' } }),
    Modal: Modal.extend({ defaultProps: { centered: true } }),
  },
})

/** Secondary text and borders must stay readable on the translucent white panels over the red background. */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: customerColorVariables,
  light: {
    '--mantine-color-dimmed': '#5E4A4D',
    '--mantine-color-default-border': '#E3D3D5',
    '--mantine-color-brand-light': '#FBE9EA',
    '--mantine-color-brand-light-hover': '#F5CDD0',
    '--mantine-color-brand-light-color': '#8B0F1A',
    '--mantine-color-green-light': '#E3F5E7',
    '--mantine-color-green-light-color': '#1B6B33',
    '--mantine-color-gray-light': '#ECE8E8',
    '--mantine-color-gray-light-color': '#544B4C',
    '--mantine-color-yellow-light': '#FFF1D6',
    '--mantine-color-yellow-light-color': '#7A4B00',
    '--tp-panel': 'rgba(255, 255, 255, 0.86)',
    '--tp-panel-head': '#F6F1F1',
  },
  dark: {},
})
