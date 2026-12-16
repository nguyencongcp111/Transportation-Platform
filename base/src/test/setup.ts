import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  // Node-environment tests (e.g. ESLint checks) have no Web Storage.
  if (typeof sessionStorage !== 'undefined') sessionStorage.clear()
})
