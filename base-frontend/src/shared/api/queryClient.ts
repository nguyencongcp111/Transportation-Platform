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
// Identical toasts share an id, so N failing queries (e.g. backend down) show one toast.
function reportError(title: string, error: unknown) {
  const message = getErrorMessage(error)
  logger.error(title, error)
  notifications.show({ id: `api-error:${title}:${message}`, color: 'red', title, message })
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      // A query or mutation can opt out when its page shows the error itself (meta.errorHandledByPage).
      onError: (error, query) => {
        if (query.meta?.errorHandledByPage) return
        reportError('Không tải được dữ liệu', error)
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _result, mutation) => {
        if (mutation.meta?.errorHandledByPage) return
        reportError('Thao tác thất bại', error)
      },
    }),
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        staleTime: 30_000,
      },
    },
  })
}
