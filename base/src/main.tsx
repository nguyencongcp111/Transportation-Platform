import '@mantine/core/styles.css'
import '@mantine/notifications/styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { AppProviders } from '@/app/AppProviders'
import { router } from '@/app/router'
import { getStartupError } from '@/app/startup'

const rootElement = document.getElementById('root')!
const startupError = getStartupError(import.meta.env)

if (startupError) {
  // Fail loudly at startup instead of later inside a lazy-loaded area.
  rootElement.textContent = `Lỗi cấu hình: ${startupError}`
} else {
  createRoot(rootElement).render(
    <StrictMode>
      <AppProviders>
        <RouterProvider router={router} />
      </AppProviders>
    </StrictMode>,
  )
}
