import { IconArrowLeft } from '@tabler/icons-react'
import type { MouseEvent } from 'react'
import { Link } from 'react-router'
import { usePhone } from '@/shared/lib/usePhone'
import classes from './BackLink.module.css'

/** The way back at the start of the booking header; on a phone only the arrow shows. */
export function BackLink({
  to,
  label,
  onClick,
}: {
  to: string
  label: string
  onClick?: (event: MouseEvent) => void
}) {
  const phone = usePhone()
  return (
    <Link to={to} className={classes.back} aria-label={label} onClick={onClick}>
      <IconArrowLeft size={phone ? 22 : 18} stroke={1.8} aria-hidden />
      {!phone && label}
    </Link>
  )
}
