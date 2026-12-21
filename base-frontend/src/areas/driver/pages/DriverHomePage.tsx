import {
  Alert,
  Button,
  Card,
  Center,
  Group,
  Loader,
  Stack,
  Switch,
  Text,
  Title,
} from '@mantine/core'
import { useState } from 'react'
import { Link } from 'react-router'
import { useDriverProfile, useSetAvailability } from '@/areas/driver/onboarding/api'
import { driverErrorMessage } from '@/areas/driver/onboarding/driverErrors'
import type { DriverProfile } from '@/areas/driver/onboarding/types'
import { ErrorFallback } from '@/shared/ui'

export function DriverHomePage() {
  const query = useDriverProfile()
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
        message={driverErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    )
  }
  const profile = query.data
  if (!profile) {
    return (
      <Card>
        <Stack>
          <Title order={3}>Bạn chưa nộp hồ sơ</Title>
          <Text c="dimmed">Nộp hồ sơ tài xế và thông tin xe để được duyệt chạy taxi.</Text>
          <Button component={Link} to="/driver/profile">
            Nộp hồ sơ
          </Button>
        </Stack>
      </Card>
    )
  }
  return (
    <Stack>
      {profile.status === 'PENDING' && (
        <Card>
          <Stack gap="xs">
            <Title order={3}>Hồ sơ đang chờ duyệt</Title>
            <Text c="dimmed">Quản trị viên sẽ xem hồ sơ và xe của bạn.</Text>
            <Button component={Link} to="/driver/profile" variant="light">
              Xem hoặc sửa hồ sơ
            </Button>
          </Stack>
        </Card>
      )}
      {profile.status === 'REJECTED' && (
        <Alert color="red" title="Hồ sơ bị từ chối">
          <Stack gap="xs">
            <Text>{profile.rejectionReason}</Text>
            <Group>
              <Button component={Link} to="/driver/profile" size="xs">
                Sửa và nộp lại
              </Button>
            </Group>
          </Stack>
        </Alert>
      )}
      {profile.status === 'APPROVED' && <AvailabilityCard profile={profile} />}
      <Card>
        <Text fw={600}>{profile.vehicle.plateNumber}</Text>
        <Text size="sm" c="dimmed">
          {profile.vehicle.vehicleTypeName} · {profile.vehicle.makeModel} · {profile.vehicle.color}
        </Text>
      </Card>
    </Stack>
  )
}

function AvailabilityCard({ profile }: { profile: DriverProfile }) {
  const setAvailability = useSetAvailability()
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function toggle(available: boolean) {
    setError(null)
    setSaving(true)
    try {
      await setAvailability(available)
    } catch (e) {
      setError(driverErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <Stack gap="xs">
        <Switch
          size="lg"
          label="Sẵn sàng nhận cuốc"
          checked={profile.availability === 'AVAILABLE'}
          disabled={saving}
          onChange={(e) => void toggle(e.currentTarget.checked)}
        />
        {error && <Text c="red">{error}</Text>}
      </Stack>
    </Card>
  )
}
