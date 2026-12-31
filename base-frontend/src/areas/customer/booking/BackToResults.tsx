import { useLocation, useNavigate } from 'react-router'
import { lastSearchUrl } from '@/areas/customer/trips/lastSearch'
import { cameFromResults } from '@/areas/customer/trips/tripLinks'
import { BackLink } from './BackLink'

/** The way back to the results: to the very place the customer left, when they came from there. */
export function BackToResults() {
  const navigate = useNavigate()
  const { state } = useLocation()
  return (
    <BackLink
      to={lastSearchUrl()}
      label="Kết quả tìm chuyến"
      onClick={(event) => {
        // Opening the link in a new tab or window stays the browser's business.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        if (!cameFromResults(state)) return
        event.preventDefault()
        void navigate(-1)
      }}
    />
  )
}
