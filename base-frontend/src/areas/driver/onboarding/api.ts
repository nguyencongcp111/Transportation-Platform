import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { ApiError } from '@/shared/api/ApiError'
import { apiFetch } from '@/shared/api/client'
import type { DriverProfile, DriverProfileInput, VehicleType } from './types'

const PROFILE_KEY = ['driver', 'me'] as const

/** The signed-in driver's profile; `null` when none has been submitted yet. */
export function useDriverProfile() {
  return useQuery({
    queryKey: PROFILE_KEY,
    queryFn: async () => {
      try {
        return await apiFetch<DriverProfile>('/drivers/me')
      } catch (error) {
        if (error instanceof ApiError && error.code === 'DRIVER_PROFILE_NOT_FOUND') return null
        throw error
      }
    },
    meta: { errorHandledByPage: true },
  })
}

export function useVehicleTypes() {
  return useQuery({
    queryKey: ['taxi', 'vehicle-types'],
    queryFn: async () =>
      (await apiFetch<VehicleType[]>('/taxi/vehicle-types')).map(({ code, name, seatCount }) => ({
        code,
        name,
        seatCount,
      })),
    staleTime: 10 * 60_000,
  })
}

/** Submits the profile; errors are shown by the form itself (no toast). */
export function useSubmitDriverProfile() {
  const queryClient = useQueryClient()
  return useCallback(
    async (input: DriverProfileInput) => {
      const profile = await apiFetch<DriverProfile>('/drivers/me', { method: 'PUT', body: input })
      queryClient.setQueryData(PROFILE_KEY, profile)
      return profile
    },
    [queryClient],
  )
}

export function useSetAvailability() {
  const queryClient = useQueryClient()
  return useCallback(
    async (available: boolean) => {
      const profile = await apiFetch<DriverProfile>('/drivers/me/availability', {
        method: 'PUT',
        body: { available },
      })
      queryClient.setQueryData(PROFILE_KEY, profile)
      return profile
    },
    [queryClient],
  )
}
