import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { AppProviders } from '@/app/AppProviders'

export function renderWithProviders(ui: ReactElement) {
  const user = userEvent.setup()
  return { user, ...render(ui, { wrapper: AppProviders }) }
}
