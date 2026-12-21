import type { ProviderApplication } from './types'

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export const problemJson = (status: number, code: string) =>
  new Response(JSON.stringify({ status, title: 'Error', detail: code, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })

export function providerApplication(
  overrides: Partial<ProviderApplication> = {},
): ProviderApplication {
  return {
    providerId: '00000000-0000-0000-0000-00000000e001',
    name: 'Nhà xe Hoàng Long',
    taxCode: '0101234567',
    address: 'Số 1 Giải Phóng, Hà Nội',
    phone: '0912345678',
    email: 'lienhe@hoanglong.vn',
    status: 'PENDING',
    rejectionReason: null,
    submittedAt: '2026-12-21T03:00:00Z',
    reviewedAt: null,
    version: 0,
    ...overrides,
  }
}
