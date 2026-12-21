import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/shared/api/client'
import type { Page } from '@/areas/admin/taxi/types'
import type { AdminProviderDetail, AdminProviderSummary, ProviderStatus } from './types'

const PAGE_SIZE = 20

export function useProviderReviews(status: ProviderStatus) {
  return useInfiniteQuery({
    queryKey: ['admin', 'providers', status],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({
        status,
        page: String(pageParam),
        size: String(PAGE_SIZE),
      })
      return apiFetch<Page<AdminProviderSummary>>(`/providers?${query}`)
    },
    initialPageParam: 0,
    getNextPageParam: (last) => (last.last ? undefined : last.page + 1),
    meta: { errorHandledByPage: true },
  })
}

export function useProviderDetail(providerId: string) {
  return useQuery({
    queryKey: ['admin', 'provider', providerId],
    queryFn: () => apiFetch<AdminProviderDetail>(`/providers/${encodeURIComponent(providerId)}`),
    meta: { errorHandledByPage: true },
  })
}

/** expectedVersion: the application version the admin reviewed (stale → 409 PROVIDER_APPLICATION_CHANGED). */
export const approveProvider = (providerId: string, expectedVersion: number) =>
  apiFetch<AdminProviderDetail>(`/providers/${encodeURIComponent(providerId)}/approve`, {
    method: 'POST',
    body: { expectedVersion },
  })

export const rejectProvider = (providerId: string, reason: string, expectedVersion: number) =>
  apiFetch<AdminProviderDetail>(`/providers/${encodeURIComponent(providerId)}/reject`, {
    method: 'POST',
    body: { reason, expectedVersion },
  })
