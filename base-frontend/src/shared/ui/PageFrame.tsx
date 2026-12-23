import type { ReactNode } from 'react'
import { PageHeader } from './PageHeader'
import classes from './PageFrame.module.css'

type PageFrameProps = {
  title: string
  description?: string
  actions?: ReactNode
  /** Filters, messages and shortcuts that stay in place above the content. */
  toolbar?: ReactNode
  /** Scrolls everything below the toolbar. Leave it out when the content is a ScrollTable. */
  scroll?: boolean
  children: ReactNode
}

/** A management page: title and toolbar stay in place, only the content below them scrolls. */
export function PageFrame({
  title,
  description,
  actions,
  toolbar,
  scroll,
  children,
}: PageFrameProps) {
  return (
    <div className={classes.frame}>
      <div className={classes.header}>
        <PageHeader title={title} description={description} actions={actions} mb={0} />
      </div>
      {toolbar && <div className={classes.toolbar}>{toolbar}</div>}
      <div className={classes.body} data-scroll={scroll || undefined}>
        {children}
      </div>
    </div>
  )
}
