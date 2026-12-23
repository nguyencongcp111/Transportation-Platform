import { Text } from '@mantine/core'
import type { ReactNode } from 'react'
import illustration from '@/app/assets/login.jpg'
import classes from './AuthLayout.module.css'

/** Sign-in pages: an illustration on the left from 62em up, the form on the right. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className={classes.page}>
      <div className={classes.picture}>
        <img src={illustration} alt="" />
      </div>
      <main className={classes.side}>
        <div className={classes.form}>
          <Text fz={15} fw={700} c="brand">
            Transportation Platform
          </Text>
          {children}
        </div>
      </main>
    </div>
  )
}
