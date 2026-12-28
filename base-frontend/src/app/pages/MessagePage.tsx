import type { ReactNode } from 'react'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { useCustomerArea } from '@/shared/theme/useCustomerArea'
import { PatternStrip } from '@/shared/ui/PatternStrip'
import classes from './MessagePage.module.css'

/** A page that only says one thing: not found, something broke. It stands outside every area's layout. */
export function MessagePage({ title, children }: { title: string; children: ReactNode }) {
  useCustomerArea()
  usePageTitle(title)
  return (
    <main className={classes.page}>
      <div className={classes.message}>
        <h1 className={classes.title}>{title}</h1>
        {children}
      </div>
      <PatternStrip />
    </main>
  )
}
