import { Button } from '@mantine/core'
import { Link } from 'react-router'
import { getErrorMessage, isNotFound } from '@/shared/api/ApiError'
import { EmptyState, ErrorFallback } from '@/shared/ui'
import { BackToResults } from './BackToResults'

/** In place of a booking page whose trip could not be loaded. */
export function TripProblem({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (isNotFound(error)) {
    return (
      <EmptyState
        title="Không tìm thấy chuyến"
        titleOrder={1}
        description="Chuyến có thể đã ngừng bán hoặc đường dẫn không đúng."
        action={
          <Button component={Link} to="/" variant="default">
            Tìm chuyến khác
          </Button>
        }
      />
    )
  }
  return (
    <>
      {/* A phone has no other way out here: the site's header and navigation are hidden. */}
      <BackToResults />
      <ErrorFallback titleOrder={1} message={getErrorMessage(error)} onRetry={onRetry} />
    </>
  )
}
