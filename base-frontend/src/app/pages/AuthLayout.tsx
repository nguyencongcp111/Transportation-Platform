import { IconArrowLeft } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { Link, ScrollRestoration } from 'react-router'
import { usePhone } from '@/shared/lib/usePhone'
import { useCustomerArea } from '@/shared/theme/useCustomerArea'
import { RoadPicture } from '@/shared/ui'
import classes from './AuthLayout.module.css'

interface Props {
  title: string
  /** Why the customer is here, under the title. */
  intro?: string
  /** False leaves the picture out on phones, so a long form fits; the phone does not download it either. */
  phonePicture?: boolean
  children: ReactNode
}

/** Sign-in pages: the road scene on the left half, the form on the right; on phones a strip above the form. */
export function AuthLayout({ title, intro, phonePicture = true, children }: Props) {
  useCustomerArea()
  const phone = usePhone()

  return (
    <div className={classes.page}>
      {(!phone || phonePicture) && (
        <div className={classes.picture}>
          {phone ? (
            <RoadPicture crop="wide" sizes="155vw" />
          ) : (
            <RoadPicture crop="tall" sizes="max(50vw, 104vh)" />
          )}
        </div>
      )}
      <main className={classes.side}>
        <span className={classes.brand}>Transportation Platform</span>
        <div className={classes.form}>
          <Link to="/" className={classes.back}>
            <IconArrowLeft size={18} stroke={1.8} aria-hidden />
            Về tìm chuyến
          </Link>
          <h1 className={classes.title}>{title}</h1>
          {intro && <p className={classes.intro}>{intro}</p>}
          <div className={classes.fields}>{children}</div>
        </div>
      </main>
      <ScrollRestoration />
    </div>
  )
}
