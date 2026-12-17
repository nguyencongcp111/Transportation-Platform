import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { setAccessTokenGetter, setUnauthorizedHandler } from '@/shared/api/client'
import { setAccessToken } from '@/shared/auth/tokenStore'
import { stubAuthServer } from './authServer'

// Pages are lazy routes: on a cold or busy machine (many test files in parallel) loading a page module can
// take longer than Testing Library's default 1 s wait for findBy*/waitFor.
configure({ asyncUtilTimeout: 5000 })

// jsdom lacks a few browser APIs that Mantine relies on.
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  })

  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.ResizeObserver = ResizeObserverStub

  Element.prototype.scrollIntoView = () => {}
}

// By default the fake backend has no session: AuthProvider restores nobody.
beforeEach(() => {
  if (typeof window !== 'undefined') stubAuthServer({ user: null })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  setAccessToken(null)
  setAccessTokenGetter(() => null)
  setUnauthorizedHandler(async () => false)
  // Node-environment tests (e.g. ESLint checks) have no Web Storage.
  if (typeof sessionStorage !== 'undefined') sessionStorage.clear()
  if (typeof localStorage !== 'undefined') localStorage.clear()
})
