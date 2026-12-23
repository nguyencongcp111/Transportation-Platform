import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { apiFetch } from '@/shared/api/client'
import type { ResourceStatus, Route, RouteInput, RouteSummary, Stop } from './types'

export function useRoutes() {
  return useQuery({
    queryKey: ['provider', 'routes'],
    queryFn: () => apiFetch<RouteSummary[]>('/routes'),
    meta: { errorHandledByPage: true },
  })
}

export function useRoute(routeId: string | undefined) {
  return useQuery({
    queryKey: ['provider', 'route', routeId],
    queryFn: () => apiFetch<Route>(`/routes/${encodeURIComponent(routeId ?? '')}`),
    enabled: routeId !== undefined,
    meta: { errorHandledByPage: true },
  })
}

/** Creates the route when `routeId` is null; errors are shown by the page (no toast). */
export function useSaveRoute() {
  const queryClient = useQueryClient()
  return useCallback(
    async (routeId: string | null, input: RouteInput) => {
      const route = await apiFetch<Route>(
        routeId ? `/routes/${encodeURIComponent(routeId)}` : '/routes',
        { method: routeId ? 'PUT' : 'POST', body: input },
      )
      queryClient.setQueryData(['provider', 'route', route.routeId], route)
      void queryClient.invalidateQueries({ queryKey: ['provider', 'routes'] })
      return route
    },
    [queryClient],
  )
}

export function useSetRouteStatus() {
  const queryClient = useQueryClient()
  return useCallback(
    async (routeId: string, status: ResourceStatus) => {
      const route = await apiFetch<Route>(`/routes/${encodeURIComponent(routeId)}/status`, {
        method: 'PUT',
        body: { status },
      })
      void queryClient.invalidateQueries({ queryKey: ['provider', 'routes'] })
      return route
    },
    [queryClient],
  )
}

export const searchStops = (query: string) =>
  apiFetch<Stop[]>(`/stops/suggestions?${new URLSearchParams({ query })}`)

export const createStop = (input: { name: string; ward: string; province: string }) =>
  apiFetch<Stop>('/stops', { method: 'POST', body: input })
