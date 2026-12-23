import { MantineProvider } from '@mantine/core'
import { Notifications } from '@mantine/notifications'
import { QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { createQueryClient } from '@/shared/api/queryClient'
import { AuthProvider } from '@/shared/auth'
import { cssVariablesResolver, theme } from '@/shared/theme/theme'

export function AppProviders({ children }: { children: ReactNode }) {
  // One client per mount, so tests never share a cache.
  const [queryClient] = useState(createQueryClient)

  return (
    <MantineProvider
      theme={theme}
      cssVariablesResolver={cssVariablesResolver}
      defaultColorScheme="light"
    >
      <Notifications position="top-right" />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>{children}</AuthProvider>
      </QueryClientProvider>
    </MantineProvider>
  )
}
