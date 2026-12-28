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

/** The results page as it was, filters included, or the home page when nothing was searched here. */
export function lastSearchUrl(): string {
  try {
    const search = sessionStorage.getItem(STORAGE_KEY)
    return search ? `/search${search}` : '/'
  } catch {
    return '/'
  }
}
