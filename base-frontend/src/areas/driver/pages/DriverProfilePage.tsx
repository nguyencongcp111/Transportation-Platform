import { Alert, Center, Loader, Stack } from '@mantine/core'
import { useNavigate } from 'react-router'
import {
  useDriverProfile,
  useSubmitDriverProfile,
  useVehicleTypes,
} from '@/areas/driver/onboarding/api'
import { driverErrorMessage } from '@/areas/driver/onboarding/driverErrors'
import { DriverProfileForm } from '@/areas/driver/onboarding/DriverProfileForm'
import { initialValues } from '@/areas/driver/onboarding/profileFormValues'
import { useAuth } from '@/shared/auth'
import { ErrorFallback, PageHeader } from '@/shared/ui'

export function DriverProfilePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const profile = useDriverProfile()
  const types = useVehicleTypes()
  const submit = useSubmitDriverProfile()

  if (profile.isPending || types.isPending) {
    return (
      <Center py="xl">
        <Loader aria-label="Đang tải hồ sơ" />
      </Center>
    )
  }
  if (profile.isError || types.isError) {
    const error = profile.error ?? types.error
    return (
      <ErrorFallback message={driverErrorMessage(error)} onRetry={() => void profile.refetch()} />
    )
  }
  const readOnly = profile.data?.status === 'APPROVED'
  return (
    <Stack>
      <PageHeader title="Hồ sơ & xe" />
      {readOnly && <Alert color="blue">Hồ sơ đã được duyệt, không sửa được.</Alert>}
      <DriverProfileForm
        key={profile.data?.submittedAt ?? 'new'}
        initial={initialValues(profile.data ?? null, {
          fullName: user?.fullName ?? '',
          phone: user?.phone ?? '',
        })}
        vehicleTypes={types.data}
        readOnly={readOnly}
        onSubmit={submit}
        onSubmitted={() => navigate('/driver')}
      />
    </Stack>
  )
}
