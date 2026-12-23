import { Table, VisuallyHidden } from '@mantine/core'
import type { ReactNode } from 'react'
import { Panel } from './Panel'
import classes from './ScrollTable.module.css'

type ScrollTableProps = {
  /** Names the scroll area for screen readers. */
  label: string
  minWidth: number
  columns: { label: string; hidden?: boolean; width?: number; align?: 'right' }[]
  /** Below the last row, inside the scroll area ("Xem thêm"). */
  footer?: ReactNode
  children: ReactNode
}

/** A list whose rows scroll under fixed column names. */
export function ScrollTable({ label, minWidth, columns, footer, children }: ScrollTableProps) {
  return (
    <Panel className={classes.panel}>
      <div className={classes.viewport} role="region" aria-label={label} tabIndex={0}>
        <Table className={classes.table} miw={minWidth} stickyHeader>
          <Table.Thead>
            <Table.Tr>
              {columns.map((column) => (
                <Table.Th key={column.label} w={column.width} ta={column.align}>
                  {column.hidden ? <VisuallyHidden>{column.label}</VisuallyHidden> : column.label}
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>{children}</Table.Tbody>
        </Table>
        {footer && <div className={classes.footer}>{footer}</div>}
      </div>
    </Panel>
  )
}
