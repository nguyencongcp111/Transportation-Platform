import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { AppProviders } from '@/app/AppProviders'
import { routes } from '@/app/routes'
import type { Role } from '@/shared/auth'
import { fakeUser, stubAuthServer, type FakeHandler } from './authServer'

export function renderWithProviders(ui: ReactElement) {
  const user = userEvent.setup()
  return { user, ...render(ui, { wrapper: AppProviders }) }
}

/**
 * Renders the real app routes at `path`. With `signedInAs`, the fake backend restores a session
 * for a user with those roles; `extra` answers other API requests.
 */
export function renderRoute(
  path: string,
  options: { signedInAs?: Role | Role[]; extra?: FakeHandler } = {},
) {
  const roles = options.signedInAs
    ? Array.isArray(options.signedInAs)
      ? options.signedInAs
      : [options.signedInAs]
    : null
  const fetchMock = stubAuthServer({ user: roles ? fakeUser(roles) : null, extra: options.extra })
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  return { fetchMock, router, ...renderWithProviders(<RouterProvider router={router} />) }
}
