export type ProviderStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'

export type AdminProviderSummary = {
  providerId: string
  name: string
  taxCode: string | null
  phone: string | null
  status: ProviderStatus
  submittedAt: string | null
}

export type AdminProviderDetail = {
  providerId: string
  name: string
  taxCode: string | null
  address: string | null
  phone: string | null
  email: string | null
  status: ProviderStatus
  rejectionReason: string | null
  submittedAt: string | null
  reviewedAt: string | null
  /** The application version the admin is looking at; approvals and rejections must name it. */
  version: number
}

export const PROVIDER_STATUS_LABEL: Record<ProviderStatus, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Bị từ chối',
  SUSPENDED: 'Tạm ngừng',
}
