import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Page } from '@/areas/admin/taxi/types'
import { apiFetch } from '@/shared/api/client'
import type { AdminUser, AssignableRole, UserAuditEntry, UserFilter } from './types'

const PAGE_SIZE = '20'
const meta = { errorHandledByPage: true }
const userPath = (userId: string) => `/users/${encodeURIComponent(userId)}`

export const useUsers = (filter: UserFilter) =>
  useInfiniteQuery({
    queryKey: ['admin', 'users', filter],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ page: String(pageParam), size: PAGE_SIZE })
      for (const [name, value] of Object.entries(filter)) if (value) query.set(name, value)
      return apiFetch<Page<AdminUser>>(`/users?${query}`)
    },
    initialPageParam: 0,
    getNextPageParam: (last) => (last.last ? undefined : last.page + 1),
    meta,
  })

export const useUser = (userId: string) =>
  useQuery({
    queryKey: ['admin', 'user', userId],
    queryFn: () => apiFetch<AdminUser>(userPath(userId)),
    meta,
  })

export const useUserAudit = (userId: string) =>
  useInfiniteQuery({
    queryKey: ['admin', 'user-audit', userId],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ page: String(pageParam), size: PAGE_SIZE })
      return apiFetch<Page<UserAuditEntry>>(`${userPath(userId)}/audit-log?${query}`)
    },
    initialPageParam: 0,
    getNextPageParam: (last) => (last.last ? undefined : last.page + 1),
    meta,
  })

/** Callers show errors themselves. Every change refreshes the list, the account and its log. */
export function useUserActions(userId: string) {
  const queryClient = useQueryClient()
  async function change(path: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown) {
    try {
      const updated = await apiFetch<AdminUser>(`${userPath(userId)}${path}`, { method, body })
      queryClient.setQueryData(['admin', 'user', userId], updated)
    } finally {
      // Also after a failure: another administrator may have changed the account.
      for (const key of ['users', 'user', 'user-audit'])
        void queryClient.invalidateQueries({ queryKey: ['admin', key] })
    }
  }
  return {
    lock: (reason: string) => change('/lock', 'POST', { reason }),
    unlock: () => change('/unlock', 'POST'),
    setRole: (role: AssignableRole, granted: boolean) =>
      change(`/roles/${role}`, granted ? 'PUT' : 'DELETE'),
  }
}
