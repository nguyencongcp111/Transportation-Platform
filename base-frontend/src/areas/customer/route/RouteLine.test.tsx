import { screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { RouteName } from './RouteLine'

it('tên tuyến đọc được là "A đến B"', () => {
  renderWithProviders(
    <h1>
      <RouteName from="Bến xe A" to="Bến xe B" />
    </h1>,
  )
  expect(screen.getByRole('heading', { name: 'Bến xe A đến Bến xe B' })).toBeInTheDocument()
})
