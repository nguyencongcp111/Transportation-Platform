import { useEffect } from 'react'

const SITE = 'Transportation Platform'

/** The browser tab's title while the calling page is on screen. */
export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · ${SITE}`
    return () => {
      document.title = SITE
    }
  }, [title])
}
