import { Loader } from '@mantine/core'
import type { ComponentProps, ReactNode } from 'react'
import { EmptyState } from './EmptyState'
import { ErrorFallback } from './ErrorFallback'
import { Panel } from './Panel'

type QueryPanelProps = {
  query: { data: unknown; isPending: boolean; error: unknown; refetch: () => unknown }
  loadingLabel: string
  errorMessage: (error: unknown) => string
  /** Shown instead of the children when there is nothing to list. */
  empty?: ComponentProps<typeof EmptyState> | false
  children: ReactNode
}

/** The loading, error and empty states of a list, each filling the place of the list. */
export function QueryPanel({
  query,
  loadingLabel,
  errorMessage,
  empty,
  children,
}: QueryPanelProps) {
  if (query.data !== undefined && !empty) return children
  return (
    <Panel center>
      {query.data !== undefined && empty ? (
        <EmptyState {...empty} />
      ) : query.isPending ? (
        <Loader aria-label={loadingLabel} />
      ) : (
        <ErrorFallback message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      )}
    </Panel>
  )
}
