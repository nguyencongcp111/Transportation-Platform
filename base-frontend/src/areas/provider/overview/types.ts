export type ProviderOverview = {
  providerId: string
  name: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'
  /** Only trips that have not departed. */
  trips: { onSale: number; saleClosed: number; draft: number }
  routes: { active: number; total: number }
  vehicles: { active: number; total: number }
}
