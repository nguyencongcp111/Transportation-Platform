// The results this tab showed last. The browser history cannot answer that: signing in to book puts the
// trip page in it twice, so "one step back" would stay on the trip.

const STORAGE_KEY = 'last-search'

export function rememberSearch(search: string): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, search)
  } catch {
    // Storage blocked: the trip page leads back to the home page.
  }
}

/** The conditions of that search, to fill the form in again. */
export function lastSearchParams(): URLSearchParams | null {
  const search = readLastSearch()
  return search ? new URLSearchParams(search) : null
}

/** The results page as it was, filters included, or the home page when nothing was searched here. */
export function lastSearchUrl(): string {
  const search = readLastSearch()
  return search ? `/search${search}` : '/'
}

function readLastSearch(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}
