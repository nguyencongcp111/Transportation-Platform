import { notifications } from '@mantine/notifications'
import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { logger } from '@/shared/lib/logger'
import { ApiError, getErrorMessage } from './ApiError'

const MAX_RETRIES = 2

function shouldRetry(failureCount: number, error: unknown): boolean {
  // Client errors (4xx) will not succeed on retry; network and server errors might.
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false
  return failureCount < MAX_RETRIES
}

// The single place where API errors are reported to the user and logged.
function reportError(title: string, error: unknown) {
  logger.error(title, error)
  notifications.show({ color: 'red', title, message: getErrorMessage(error) })
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => reportError('Không tải được dữ liệu', error),
    }),
    mutationCache: new MutationCache({
      onError: (error) => reportError('Thao tác thất bại', error),
    }),
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        staleTime: 30_000,
      },
    },
  })
}
