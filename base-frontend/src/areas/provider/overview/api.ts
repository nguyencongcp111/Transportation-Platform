import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/shared/api/client'
import type { ProviderOverview } from './types'

export const useProviderOverview = () =>
  useQuery({
    queryKey: ['provider', 'overview'],
    queryFn: () => apiFetch<ProviderOverview>('/providers/me/overview'),
    // Trips, routes and vehicles change on other pages: count again on every visit.
    staleTime: 0,
    meta: { errorHandledByPage: true },
  })
