import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { lastSearchParams } from '@/areas/customer/trips/lastSearch'
import { SearchForm } from '@/areas/customer/trips/SearchForm'
import { initialFromParams } from '@/areas/customer/trips/searchParams'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import busMedium from '@/shared/assets/home/home-bus-1920.webp'
import busLarge from '@/shared/assets/home/home-bus-3168.webp'
import busSmall from '@/shared/assets/home/home-bus-960.webp'
import { PatternStrip } from '@/shared/ui'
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
      <div className={classes.picture}>
        <img
          src={busMedium}
          srcSet={`${busSmall} 960w, ${busMedium} 1920w, ${busLarge} 3168w`}
          // As wide as the page, or wider where its height decides.
          sizes="(max-width: 47.9375em) max(100vw, 590px), max(100vw, 1061px)"
          width={3168}
          height={1344}
          alt=""
          fetchPriority="high"
        />
      </div>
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
