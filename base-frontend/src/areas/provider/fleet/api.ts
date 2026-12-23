import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import type { ResourceStatus } from '@/areas/provider/catalog/types'
import { apiFetch } from '@/shared/api/client'
import type {
  SeatClass,
  SeatLayout,
  SeatLayoutSummary,
  SeatLayoutTemplate,
  TemplateCode,
  Vehicle,
  VehicleCategory,
  VehicleInput,
  VehicleType,
} from './types'

const ME = '/providers/me'
const meta = { errorHandledByPage: true }

export const useSeatClasses = () =>
  useQuery({
    queryKey: ['provider', 'seat-classes'],
    queryFn: () => apiFetch<SeatClass[]>(`${ME}/seat-classes`),
    meta,
  })

export const useVehicleTypes = () =>
  useQuery({
    queryKey: ['provider', 'vehicle-types'],
    queryFn: () => apiFetch<VehicleType[]>(`${ME}/vehicle-types`),
    meta,
  })

export const useSeatLayoutTemplates = () =>
  useQuery({
    queryKey: ['provider', 'seat-layout-templates'],
    queryFn: () => apiFetch<SeatLayoutTemplate[]>(`${ME}/seat-layout-templates`),
    staleTime: 60 * 60_000,
    meta,
  })

export const useSeatLayouts = () =>
  useQuery({
    queryKey: ['provider', 'seat-layouts'],
    queryFn: () => apiFetch<SeatLayoutSummary[]>(`${ME}/seat-layouts`),
    meta,
  })

export const useSeatLayout = (layoutId: string | undefined) =>
  useQuery({
    queryKey: ['provider', 'seat-layout', layoutId],
    queryFn: () => apiFetch<SeatLayout>(`${ME}/seat-layouts/${encodeURIComponent(layoutId ?? '')}`),
    enabled: layoutId !== undefined,
    meta,
  })

export const useVehicles = () =>
  useQuery({
    queryKey: ['provider', 'vehicles'],
    queryFn: () => apiFetch<Vehicle[]>('/vehicles'),
    meta,
  })

/** Mutations: callers show errors themselves; lists are refreshed on success. */
export function useFleetActions() {
  const queryClient = useQueryClient()
  const refresh = useCallback(
    (key: string) => void queryClient.invalidateQueries({ queryKey: ['provider', key] }),
    [queryClient],
  )
  return {
    saveSeatClass: useCallback(
      async (id: string | null, input: { name: string; amenities: string[] }) => {
        const saved = await apiFetch<SeatClass>(
          id ? `${ME}/seat-classes/${encodeURIComponent(id)}` : `${ME}/seat-classes`,
          { method: id ? 'PUT' : 'POST', body: input },
        )
        refresh('seat-classes')
        return saved
      },
      [refresh],
    ),
    saveVehicleType: useCallback(
      async (id: string | null, input: { name: string; category: VehicleCategory }) => {
        const saved = await apiFetch<VehicleType>(
          id ? `${ME}/vehicle-types/${encodeURIComponent(id)}` : `${ME}/vehicle-types`,
          { method: id ? 'PUT' : 'POST', body: input },
        )
        refresh('vehicle-types')
        return saved
      },
      [refresh],
    ),
    createSeatLayout: useCallback(
      async (input: {
        name: string
        templateCode: TemplateCode
        defaultSeatClassId: string
        deckSeatClassIds?: Record<string, string>
      }) => {
        const saved = await apiFetch<SeatLayout>(`${ME}/seat-layouts`, {
          method: 'POST',
          body: input,
        })
        refresh('seat-layouts')
        return saved
      },
      [refresh],
    ),
    createCustomSeatLayout: useCallback(
      async (input: {
        name: string
        rows: number
        cols: number
        seatCount: number
        defaultSeatClassId: string
        seats: { seatCode: string; row: number; col: number }[]
      }) => {
        const saved = await apiFetch<SeatLayout>(`${ME}/seat-layouts/custom`, {
          method: 'POST',
          body: input,
        })
        refresh('seat-layouts')
        return saved
      },
      [refresh],
    ),
    assignSeats: useCallback(
      async (layoutId: string, assignments: { seatCode: string; seatClassId: string }[]) => {
        const saved = await apiFetch<SeatLayout>(
          `${ME}/seat-layouts/${encodeURIComponent(layoutId)}/seat-classes`,
          { method: 'PUT', body: { assignments } },
        )
        queryClient.setQueryData(['provider', 'seat-layout', layoutId], saved)
        refresh('seat-layouts')
        return saved
      },
      [queryClient, refresh],
    ),
    renameSeat: useCallback(
      async (layoutId: string, seatCode: string, newSeatCode: string) => {
        const saved = await apiFetch<SeatLayout>(
          `${ME}/seat-layouts/${encodeURIComponent(layoutId)}/seat-name`,
          { method: 'PUT', body: { seatCode, newSeatCode } },
        )
        queryClient.setQueryData(['provider', 'seat-layout', layoutId], saved)
        return saved
      },
      [queryClient],
    ),
    saveVehicle: useCallback(
      async (id: string | null, input: VehicleInput) => {
        const saved = await apiFetch<Vehicle>(
          id ? `/vehicles/${encodeURIComponent(id)}` : '/vehicles',
          {
            method: id ? 'PUT' : 'POST',
            body: input,
          },
        )
        refresh('vehicles')
        return saved
      },
      [refresh],
    ),
    setVehicleStatus: useCallback(
      async (id: string, status: ResourceStatus) => {
        const saved = await apiFetch<Vehicle>(`/vehicles/${encodeURIComponent(id)}/status`, {
          method: 'PUT',
          body: { status },
        })
        refresh('vehicles')
        return saved
      },
      [refresh],
    ),
  }
}
