import { Button } from '@mantine/core'
import { useEffect } from 'react'
import { isRouteErrorResponse, useRouteError } from 'react-router'
import { logger } from '@/shared/lib/logger'
import { MessagePage } from './MessagePage'
import { NotFoundPage } from './NotFoundPage'

export function RouteErrorPage() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404

  useEffect(() => {
    if (!notFound) logger.error('Route error', error)
  }, [error, notFound])

  if (notFound) return <NotFoundPage />

  return (
    <MessagePage title="Đã có lỗi xảy ra">
      <p>Trang gặp sự cố ngoài ý muốn.</p>
      <Button onClick={() => window.location.reload()}>Thử lại</Button>
    </MessagePage>
  )
}
