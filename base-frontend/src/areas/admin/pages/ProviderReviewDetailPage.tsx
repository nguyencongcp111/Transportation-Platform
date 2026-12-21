import {
  Alert,
  Badge,
  Button,
  Card,
  Center,
  Group,
  Loader,
  Stack,
  Text,
  Textarea,
} from '@mantine/core'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'
import { approveProvider, rejectProvider, useProviderDetail } from '@/areas/admin/providers/api'
import { providerReviewErrorMessage } from '@/areas/admin/providers/providerReviewErrors'
import { PROVIDER_STATUS_LABEL, type AdminProviderDetail } from '@/areas/admin/providers/types'
import { ApiError } from '@/shared/api/ApiError'
import { formatDate, formatTime } from '@/shared/lib/format'
import { ErrorFallback, PageHeader } from '@/shared/ui'

const STATUS_COLOR = {
  PENDING: 'yellow',
  APPROVED: 'green',
  REJECTED: 'red',
  SUSPENDED: 'gray',
} as const

export function ProviderReviewDetailPage() {
  const { providerId = '' } = useParams()
  const query = useProviderDetail(providerId)

  if (query.isPending) {
    return (
      <Center py="xl">
        <Loader aria-label="Đang tải hồ sơ" />
      </Center>
    )
  }
  if (query.isError) {
    return (
      <ErrorFallback
        message={providerReviewErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    )
  }
  return <Review provider={query.data} onStale={() => void query.refetch()} />
}

function Review({ provider, onStale }: { provider: AdminProviderDetail; onStale: () => void }) {
  const queryClient = useQueryClient()
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function run(action: () => Promise<AdminProviderDetail>) {
    setError(null)
    setSaving(true)
    try {
      const updated = await action()
      queryClient.setQueryData(['admin', 'provider', provider.providerId], updated)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] })
      setRejecting(false)
    } catch (e) {
      setError(providerReviewErrorMessage(e))
      if (
        e instanceof ApiError &&
        (e.code === 'PROVIDER_NOT_PENDING' || e.code === 'PROVIDER_APPLICATION_CHANGED')
      ) {
        onStale()
      }
    } finally {
      setSaving(false)
    }
  }

  function confirmReject() {
    const trimmed = reason.trim()
    if (!trimmed || trimmed.length > 500) {
      setReasonError('Vui lòng nhập lý do từ chối.')
      return
    }
    setReasonError(null)
    void run(() => rejectProvider(provider.providerId, trimmed, provider.version))
  }

  return (
    <Stack>
      <PageHeader
        title={provider.name}
        description={
          provider.submittedAt
            ? `Nộp lúc ${formatTime(provider.submittedAt)} ${formatDate(provider.submittedAt)}`
            : undefined
        }
      />
      {error && <Alert color="red">{error}</Alert>}
      <Card>
        <Stack gap="xs">
          <Group>
            <Badge color={STATUS_COLOR[provider.status]}>
              {PROVIDER_STATUS_LABEL[provider.status]}
            </Badge>
          </Group>
          <Text>Mã số thuế: {provider.taxCode ?? '—'}</Text>
          <Text>Địa chỉ: {provider.address ?? '—'}</Text>
          <Text>Số điện thoại: {provider.phone ?? '—'}</Text>
          <Text>Email: {provider.email ?? '—'}</Text>
          {provider.rejectionReason && (
            <Text c="red">Lý do từ chối: {provider.rejectionReason}</Text>
          )}
        </Stack>
      </Card>
      {provider.status === 'PENDING' && (
        <Card>
          <Stack>
            <Group>
              <Button
                loading={saving}
                onClick={() =>
                  void run(() => approveProvider(provider.providerId, provider.version))
                }
              >
                Duyệt
              </Button>
              <Button
                variant="light"
                color="red"
                disabled={saving}
                onClick={() => setRejecting(true)}
              >
                Từ chối
              </Button>
            </Group>
            {rejecting && (
              <Stack>
                <Textarea
                  label="Lý do từ chối"
                  withAsterisk
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.currentTarget.value)}
                  error={reasonError}
                />
                <Group>
                  <Button color="red" loading={saving} onClick={confirmReject}>
                    Xác nhận từ chối
                  </Button>
                </Group>
              </Stack>
            )}
          </Stack>
        </Card>
      )}
    </Stack>
  )
}
