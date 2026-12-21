import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { ApiError } from '@/shared/api/ApiError'
import { apiFetch } from '@/shared/api/client'
import type { ProviderApplication, ProviderApplicationInput } from './types'

const APPLICATION_KEY = ['provider-application', 'me'] as const

/** The signed-in user's provider application; `null` when none has been submitted yet. */
export function useProviderApplication(enabled: boolean) {
  return useQuery({
    queryKey: APPLICATION_KEY,
    queryFn: async () => {
      try {
        return await apiFetch<ProviderApplication>('/providers/me/application')
      } catch (error) {
        if (error instanceof ApiError && error.code === 'PROVIDER_APPLICATION_NOT_FOUND')
          return null
        throw error
      }
    },
    enabled,
    meta: { errorHandledByPage: true },
  })
}

/** Submits or resubmits the application; errors are shown by the form itself (no toast). */
export function useSubmitProviderApplication() {
  const queryClient = useQueryClient()
  return useCallback(
    async (input: ProviderApplicationInput) => {
      const application = await apiFetch<ProviderApplication>('/providers/me/application', {
        method: 'PUT',
        body: input,
      })
      queryClient.setQueryData(APPLICATION_KEY, application)
      return application
    },
    [queryClient],
  )
}
