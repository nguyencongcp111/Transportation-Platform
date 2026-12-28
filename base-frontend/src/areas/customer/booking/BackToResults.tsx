import { IconArrowLeft } from '@tabler/icons-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { lastSearchUrl } from '@/areas/customer/trips/lastSearch'
import { cameFromResults } from '@/areas/customer/trips/tripLinks'
import { usePhone } from '@/shared/lib/usePhone'
import classes from './BackToResults.module.css'

const LABEL = 'Kết quả tìm chuyến'

/** The way back to the results: to the very place the customer left, when they came from there. */
export function BackToResults() {
  const phone = usePhone()
  const navigate = useNavigate()
  const { state } = useLocation()
  return (
    <Link
      to={lastSearchUrl()}
      className={classes.back}
      aria-label={LABEL}
      onClick={(event) => {
        // Opening the link in a new tab or window stays the browser's business.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        if (!cameFromResults(state)) return
        event.preventDefault()
        void navigate(-1)
      }}
    >
      <IconArrowLeft size={phone ? 22 : 18} stroke={1.8} aria-hidden />
      {!phone && LABEL}
    </Link>
  )
}
