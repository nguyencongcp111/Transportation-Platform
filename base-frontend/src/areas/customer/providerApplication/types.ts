export type ProviderStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'

/** The signed-in user's provider application (transport-service). */
export type ProviderApplication = {
  providerId: string
  name: string
  taxCode: string
  address: string
  phone: string
  email: string
  status: ProviderStatus
  rejectionReason: string | null
  submittedAt: string
  reviewedAt: string | null
  version: number
}

export type ProviderApplicationInput = Pick<
  ProviderApplication,
  'name' | 'taxCode' | 'address' | 'phone' | 'email'
>
