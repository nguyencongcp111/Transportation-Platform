import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { setAccessTokenGetter, setUnauthorizedHandler } from '@/shared/api/client'
import { setAccessToken } from '@/shared/auth/tokenStore'
import { stubAuthServer } from './authServer'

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
