import { Box, type BoxProps } from '@mantine/core'
import type { ReactNode } from 'react'
import classes from './Panel.module.css'

type PanelProps = BoxProps & {
  /** Fills the rest of the page and centers its content: loading, error and empty states. */
  center?: boolean
  children: ReactNode
}

/** A nearly opaque white surface on top of the translucent page block. */
export function Panel({ center, className, children, ...box }: PanelProps) {
  return (
    <Box
      {...box}
      mod={{ center }}
      className={className ? `${classes.panel} ${className}` : classes.panel}
    >
      {children}
    </Box>
  )
}
