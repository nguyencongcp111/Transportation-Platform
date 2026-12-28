import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { lastSearchParams } from '@/areas/customer/trips/lastSearch'
import { SearchForm } from '@/areas/customer/trips/SearchForm'
import { initialFromParams } from '@/areas/customer/trips/searchParams'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { PatternStrip, RoadStrip } from '@/shared/ui'
import classes from './CustomerHomePage.module.css'

export function CustomerHomePage() {
  usePageTitle('Tìm chuyến')
  const [params] = useSearchParams()
  // A link that names a route wins; otherwise the form keeps what this tab searched last.
  const [initial] = useState(() =>
    initialFromParams(params.has('origin') ? params : (lastSearchParams() ?? params)),
  )

  return (
    <>
      <RoadStrip />
      <section className={classes.card} aria-labelledby="search-title">
        <h1 id="search-title" className={classes.title}>
          Bạn muốn đi đâu?
        </h1>
        <p className={classes.intro}>Tìm chuyến xe khách, limousine theo tuyến và ngày đi.</p>
        <SearchForm initial={initial} />
      </section>
      <div className={classes.end}>
        <PatternStrip />
      </div>
    </>
  )
}
