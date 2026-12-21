import { Alert, Badge, Button, Card, Center, Group, Loader, Stack, TextInput } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  useProviderApplication,
  useSubmitProviderApplication,
} from '@/areas/customer/providerApplication/api'
import {
  EMAIL_PATTERN,
  PHONE_PATTERN,
  TAX_CODE_PATTERN,
  providerErrorMessage,
} from '@/areas/customer/providerApplication/providerErrors'
import type {
  ProviderApplication,
  ProviderApplicationInput,
  ProviderStatus,
} from '@/areas/customer/providerApplication/types'
import { ApiError } from '@/shared/api/ApiError'
import { authErrorMessage, refreshSession, useAuth } from '@/shared/auth'
import { ErrorFallback, PageHeader } from '@/shared/ui'

const STATUS: Record<ProviderStatus, { label: string; color: string }> = {
  PENDING: { label: 'Chờ duyệt', color: 'yellow' },
  APPROVED: { label: 'Đã duyệt', color: 'green' },
  REJECTED: { label: 'Bị từ chối', color: 'red' },
  SUSPENDED: { label: 'Tạm ngừng', color: 'gray' },
}

const EMPTY: ProviderApplicationInput = { name: '', taxCode: '', address: '', phone: '', email: '' }

/** A signed-in user applies to sell coach trips as a provider (task 15); an admin then reviews it. */
export function ProviderApplicationPage() {
  const { user } = useAuth()
  const application = useProviderApplication(user !== null)

  if (!user) {
    return (
      <>
        <PageHeader title="Đăng ký nhà xe" />
        <Card>
          <Button component={Link} to="/login?redirectTo=%2Fprovider-application">
            Đăng nhập
          </Button>
        </Card>
      </>
    )
  }
  if (application.isPending) {
    return (
      <Center py="xl">
        <Loader aria-label="Đang tải hồ sơ" />
      </Center>
    )
  }
  if (application.isError) {
    return (
      <ErrorFallback
        message={providerErrorMessage(application.error)}
        onRetry={() => void application.refetch()}
      />
    )
  }

  const current = application.data
  return (
    <Stack>
      <PageHeader
        title="Đăng ký nhà xe"
        actions={
          current && (
            <Badge color={STATUS[current.status].color} size="lg">
              {STATUS[current.status].label}
            </Badge>
          )
        }
      />
      {current?.status === 'APPROVED' || current?.status === 'SUSPENDED' ? (
        <ReviewedCard application={current} />
      ) : (
        <>
          {current?.status === 'REJECTED' && (
            <Alert color="red">Hồ sơ bị từ chối: {current.rejectionReason}</Alert>
          )}
          {current?.status === 'PENDING' && (
            <Alert color="blue">
              Hồ sơ đang chờ quản trị viên duyệt. Bạn vẫn có thể sửa và gửi lại.
            </Alert>
          )}
          <ApplicationForm key={current?.version ?? 'new'} current={current} />
        </>
      )}
    </Stack>
  )
}

/** Approval grants the provider role on the server; a refreshed session carries it (plan P8). */
function ReviewedCard({ application }: { application: ProviderApplication }) {
  const { user, applySession } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function enterProviderArea() {
    setError(null)
    setBusy(true)
    try {
      if (!user?.roles.includes('provider')) {
        // Shared, locked refresh: refresh tokens rotate and a parallel refresh would revoke every session.
        const session = await refreshSession()
        if (!session) {
          setError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
          return
        }
        applySession(session)
      }
      navigate('/provider')
    } catch (e) {
      setError(authErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (application.status === 'SUSPENDED') {
    return <Alert color="gray">Nhà xe đang tạm ngừng hoạt động.</Alert>
  }
  return (
    <Card>
      <Stack>
        <Alert color="green">Nhà xe đã được duyệt.</Alert>
        {error && <Alert color="red">{error}</Alert>}
        <Group>
          <Button onClick={() => void enterProviderArea()} loading={busy}>
            Vào khu vực Nhà xe
          </Button>
        </Group>
      </Stack>
    </Card>
  )
}

type Errors = Partial<Record<keyof ProviderApplicationInput, string>>

function validate(values: ProviderApplicationInput): Errors {
  const errors: Errors = {}
  if (!values.name.trim()) errors.name = 'Vui lòng nhập tên nhà xe.'
  if (!TAX_CODE_PATTERN.test(values.taxCode.trim()))
    errors.taxCode = 'Mã số thuế gồm 10 chữ số, hoặc 10 chữ số, dấu gạch và 3 chữ số.'
  if (!values.address.trim()) errors.address = 'Vui lòng nhập địa chỉ.'
  if (!PHONE_PATTERN.test(values.phone.trim()))
    errors.phone = 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.'
  if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = 'Email không hợp lệ.'
  return errors
}

function ApplicationForm({ current }: { current: ProviderApplication | null }) {
  const submit = useSubmitProviderApplication()
  const [values, setValues] = useState<ProviderApplicationInput>(
    current
      ? {
          name: current.name,
          taxCode: current.taxCode,
          address: current.address,
          phone: current.phone,
          email: current.email,
        }
      : EMPTY,
  )
  const [errors, setErrors] = useState<Errors>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFailure(null)
    const next = validate(values)
    setErrors(next)
    if (Object.keys(next).length > 0) return
    setSaving(true)
    try {
      await submit({
        name: values.name.trim(),
        taxCode: values.taxCode.trim(),
        address: values.address.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
      })
    } catch (e) {
      if (e instanceof ApiError && e.code === 'TAX_CODE_ALREADY_REGISTERED')
        setErrors({ taxCode: providerErrorMessage(e) })
      else setFailure(providerErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const field = (name: keyof ProviderApplicationInput, label: string, type = 'text') => (
    <TextInput
      label={label}
      type={type}
      value={values[name]}
      error={errors[name]}
      onChange={(e) => {
        const value = e.currentTarget.value
        setValues((v) => ({ ...v, [name]: value }))
      }}
    />
  )

  const action =
    current === null
      ? 'Gửi hồ sơ'
      : current.status === 'REJECTED'
        ? 'Gửi lại hồ sơ'
        : 'Cập nhật hồ sơ'
  return (
    <Card>
      <form onSubmit={handleSubmit} noValidate>
        <Stack>
          {failure && <Alert color="red">{failure}</Alert>}
          {field('name', 'Tên nhà xe')}
          {field('taxCode', 'Mã số thuế')}
          {field('address', 'Địa chỉ')}
          {field('phone', 'Số điện thoại liên hệ', 'tel')}
          {field('email', 'Email liên hệ', 'email')}
          <Group justify="flex-end">
            <Button type="submit" loading={saving}>
              {action}
            </Button>
          </Group>
        </Stack>
      </form>
    </Card>
  )
}
