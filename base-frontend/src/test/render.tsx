import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { AppProviders } from '@/app/AppProviders'
import { routes } from '@/app/routes'
import { createMockUser, MOCK_AUTH_STORAGE_KEY, type Role } from '@/shared/auth'

export function renderWithProviders(ui: ReactElement) {
  const user = userEvent.setup()
  return { user, ...render(ui, { wrapper: AppProviders }) }
}

/** Renders the real app routes at `path`, optionally signed in with a mock role. */
export function renderRoute(path: string, options: { signedInAs?: Role } = {}) {
  if (options.signedInAs) {
    sessionStorage.setItem(
      MOCK_AUTH_STORAGE_KEY,
      JSON.stringify(createMockUser(options.signedInAs)),
    )
  }
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  return renderWithProviders(<RouterProvider router={router} />)
}
