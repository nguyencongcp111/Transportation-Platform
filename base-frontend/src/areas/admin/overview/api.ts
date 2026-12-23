import { useQuery } from '@tanstack/react-query'
import type { Page } from '@/areas/admin/taxi/types'
import { apiFetch } from '@/shared/api/client'

/** How many items a paged admin list has, e.g. "/users?status=ACTIVE". */
export const useCount = (path: string) =>
  useQuery({
    queryKey: ['admin', 'count', path],
    queryFn: async () => {
      const separator = path.includes('?') ? '&' : '?'
      return (await apiFetch<Page<unknown>>(`${path}${separator}size=1`)).totalElements
    },
    staleTime: 0,
    meta: { errorHandledByPage: true },
  })
