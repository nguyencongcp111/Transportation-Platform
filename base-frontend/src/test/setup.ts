import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { setAccessTokenGetter, setUnauthorizedHandler } from '@/shared/api/client'
import { setAccessToken } from '@/shared/auth/tokenStore'
import { stubAuthServer } from './authServer'
import { setViewport } from './viewport'

// Pages are lazy routes: on a cold or busy machine (many test files in parallel) loading a page module or
// rendering a large form can take several seconds; Testing Library waits only 1 s in findBy*/waitFor by default.
configure({ asyncUtilTimeout: 10_000 })

// jsdom lacks a few browser APIs that Mantine relies on.
if (typeof window !== 'undefined') {
  setViewport(false)

  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.ResizeObserver = ResizeObserverStub

  Element.prototype.scrollIntoView = () => {}
  window.scrollTo = () => {}
}

// By default the fake backend has no session: AuthProvider restores nobody.
beforeEach(() => {
  if (typeof window === 'undefined') return
  stubAuthServer({ user: null })
  setViewport(false)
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
