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
import { approveDriver, rejectDriver, useDriverDetail } from '@/areas/admin/taxi/api'
import { adminTaxiErrorMessage } from '@/areas/admin/taxi/adminTaxiErrors'
import { STATUS_LABEL, type AdminDriverDetail } from '@/areas/admin/taxi/types'
import { ApiError } from '@/shared/api/ApiError'
import { formatDate, formatTime } from '@/shared/lib/format'
import { ErrorFallback, PageHeader } from '@/shared/ui'

const STATUS_COLOR = { PENDING: 'yellow', APPROVED: 'green', REJECTED: 'red' } as const

export function DriverReviewDetailPage() {
  const { driverId = '' } = useParams()
  const query = useDriverDetail(driverId)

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
        message={adminTaxiErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    )
  }
  return <Review driver={query.data} onStale={() => void query.refetch()} />
}

function Review({ driver, onStale }: { driver: AdminDriverDetail; onStale: () => void }) {
  const queryClient = useQueryClient()
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function run(action: () => Promise<AdminDriverDetail>) {
    setError(null)
    setSaving(true)
    try {
      const updated = await action()
      queryClient.setQueryData(['admin', 'driver', driver.driverId], updated)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'drivers'] })
      setRejecting(false)
    } catch (e) {
      setError(adminTaxiErrorMessage(e))
      if (
        e instanceof ApiError &&
        (e.code === 'DRIVER_NOT_PENDING' || e.code === 'DRIVER_PROFILE_CHANGED')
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
    void run(() => rejectDriver(driver.driverId, trimmed, driver.version))
  }

  return (
    <Stack>
      <PageHeader
        title={driver.fullName}
        description={`Nộp lúc ${formatTime(driver.submittedAt)} ${formatDate(driver.submittedAt)}`}
      />
      {error && <Alert color="red">{error}</Alert>}
      <Card>
        <Stack gap="xs">
          <Group>
            <Badge color={STATUS_COLOR[driver.status]}>{STATUS_LABEL[driver.status]}</Badge>
          </Group>
          <Text>Số điện thoại: {driver.phone}</Text>
          <Text>
            Giấy phép lái xe: <span>{driver.licenseNumber}</span>
          </Text>
          <Text>
            Xe: {driver.vehicle.plateNumber} · {driver.vehicle.vehicleTypeName} ·{' '}
            {driver.vehicle.makeModel} · {driver.vehicle.color}
          </Text>
          {driver.rejectionReason && <Text c="red">Lý do từ chối: {driver.rejectionReason}</Text>}
        </Stack>
      </Card>
      {driver.status === 'PENDING' && (
        <Card>
          <Stack>
            <Group>
              <Button
                loading={saving}
                onClick={() => void run(() => approveDriver(driver.driverId, driver.version))}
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
