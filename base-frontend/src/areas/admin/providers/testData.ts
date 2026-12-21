import type { AdminProviderDetail, AdminProviderSummary } from './types'

export const PROVIDER_ID = '00000000-0000-0000-0000-00000000e001'

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export const problemJson = (status: number, code: string) =>
  new Response(JSON.stringify({ status, title: 'Error', detail: code, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })

export const page = <T>(content: T[]) => ({
  content,
  page: 0,
  size: 20,
  totalElements: content.length,
  totalPages: 1,
  first: true,
  last: true,
})

export function providerSummary(
  overrides: Partial<AdminProviderSummary> = {},
): AdminProviderSummary {
  return {
    providerId: PROVIDER_ID,
    name: 'Nhà xe Hoàng Long',
    taxCode: '0101234567',
    phone: '0912345678',
    status: 'PENDING',
    submittedAt: '2026-12-21T03:00:00Z',
    ...overrides,
  }
}

export function providerDetail(overrides: Partial<AdminProviderDetail> = {}): AdminProviderDetail {
  return {
    providerId: PROVIDER_ID,
    name: 'Nhà xe Hoàng Long',
    taxCode: '0101234567',
    address: 'Số 1 Giải Phóng, Hà Nội',
    phone: '0912345678',
    email: 'lienhe@hoanglong.vn',
    status: 'PENDING',
    rejectionReason: null,
    submittedAt: '2026-12-21T03:00:00Z',
    reviewedAt: null,
    version: 2,
    ...overrides,
  }
}
