import { Center } from '@mantine/core'
import { useEffect } from 'react'
import { isRouteErrorResponse, useRouteError } from 'react-router'
import { logger } from '@/shared/lib/logger'
import { ErrorFallback } from '@/shared/ui'
import { NotFoundPage } from './NotFoundPage'

export function RouteErrorPage() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404

  useEffect(() => {
    if (!notFound) logger.error('Route error', error)
  }, [error, notFound])

  if (notFound) return <NotFoundPage />

  return (
    <Center mih="100dvh" p="md">
      <ErrorFallback
        message="Trang gặp sự cố ngoài ý muốn."
        onRetry={() => window.location.reload()}
      />
    </Center>
  )
}
