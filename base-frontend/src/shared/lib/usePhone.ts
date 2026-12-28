import { useMediaQuery } from '@mantine/hooks'

/** Below Mantine's `sm` (48em), where the bottom navigation shows. Known on the first render: no jump. */
export function usePhone(): boolean {
  return useMediaQuery('(max-width: 47.9375em)', false, { getInitialValueInEffect: false }) ?? false
}
