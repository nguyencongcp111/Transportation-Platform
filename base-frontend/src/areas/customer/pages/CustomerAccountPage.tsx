import {
  Alert,
  Button,
  Card,
  Group,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  authApi,
  authErrorMessage,
  hasErrorCode,
  passwordError,
  useAuth,
  type AuthUser,
} from '@/shared/auth'
import { PageHeader } from '@/shared/ui'

const PHONE = /^0\d{9,10}$/

export function CustomerAccountPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) {
    return (
      <>
        <PageHeader title="Tài khoản" />
        <Card>
          <Button component={Link} to="/login?redirectTo=%2Faccount">
            Đăng nhập
          </Button>
        </Card>
      </>
    )
  }

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <>
      <PageHeader
        title="Tài khoản"
        actions={
          <Button variant="light" onClick={handleLogout}>
            Đăng xuất
          </Button>
        }
      />
      <Stack>
        <ProfileCard key={user.id} user={user} />
        <DriverCard user={user} />
        <ProviderCard user={user} />
        <PasswordCard />
      </Stack>
    </>
  )
}

function ProfileCard({ user }: { user: AuthUser }) {
  const { setUser } = useAuth()
  const [fullName, setFullName] = useState(user.fullName)
  const [phone, setPhone] = useState(user.phone ?? '')
  const [errors, setErrors] = useState<{ fullName?: string; phone?: string }>({})
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setResult(null)
    const next: typeof errors = {}
    if (!fullName.trim()) next.fullName = 'Vui lòng nhập họ và tên.'
    if (phone.trim() && !PHONE.test(phone.trim())) {
      next.phone = 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.'
    }
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setSaving(true)
    try {
      const updated = await authApi.updateMe({ fullName, phone: phone.trim() || null })
      setUser(updated)
      setResult({ ok: true, message: 'Đã lưu hồ sơ.' })
    } catch (err) {
      if (hasErrorCode(err, 'PHONE_ALREADY_EXISTS')) setErrors({ phone: authErrorMessage(err) })
      else setResult({ ok: false, message: authErrorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} noValidate>
        <Stack>
          <Title order={2} size="h4">
            Hồ sơ
          </Title>
          <Text size="sm" c="dimmed">
            {user.email}
          </Text>
          {result && <Alert color={result.ok ? 'green' : 'red'}>{result.message}</Alert>}
          <TextInput
            label="Họ và tên"
            value={fullName}
            error={errors.fullName}
            onChange={(e) => setFullName(e.currentTarget.value)}
          />
          <TextInput
            label="Số điện thoại"
            type="tel"
            autoComplete="tel"
            value={phone}
            error={errors.phone}
            onChange={(e) => setPhone(e.currentTarget.value)}
          />
          <Group justify="flex-end">
            <Button type="submit" loading={saving}>
              Lưu thay đổi
            </Button>
          </Group>
        </Stack>
      </form>
    </Card>
  )
}

function PasswordCard() {
  const { applySession } = useAuth()
  const [values, setValues] = useState({ current: '', next: '', confirm: '' })
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({})
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setResult(null)
    const next: typeof errors = {}
    if (!values.current) next.current = 'Vui lòng nhập mật khẩu hiện tại.'
    const nextError = passwordError(values.next)
    if (nextError) next.next = nextError
    if (values.confirm !== values.next) next.confirm = 'Mật khẩu nhập lại không khớp.'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setSaving(true)
    try {
      // The server revokes every other session and signs this device in again.
      applySession(
        await authApi.changePassword({ currentPassword: values.current, newPassword: values.next }),
      )
      setValues({ current: '', next: '', confirm: '' })
      setResult({ ok: true, message: 'Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.' })
    } catch (err) {
      if (hasErrorCode(err, 'INVALID_CURRENT_PASSWORD'))
        setErrors({ current: authErrorMessage(err) })
      else setResult({ ok: false, message: authErrorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  const set = (field: keyof typeof values) => (value: string) =>
    setValues((v) => ({ ...v, [field]: value }))

  return (
    <Card>
      <form onSubmit={handleSubmit} noValidate>
        <Stack>
          <Title order={2} size="h4">
            Đổi mật khẩu
          </Title>
          {result && <Alert color={result.ok ? 'green' : 'red'}>{result.message}</Alert>}
          <PasswordInput
            label="Mật khẩu hiện tại"
            autoComplete="current-password"
            value={values.current}
            error={errors.current}
            onChange={(e) => set('current')(e.currentTarget.value)}
          />
          <PasswordInput
            label="Mật khẩu mới"
            autoComplete="new-password"
            value={values.next}
            error={errors.next}
            onChange={(e) => set('next')(e.currentTarget.value)}
          />
          <PasswordInput
            label="Nhập lại mật khẩu mới"
            autoComplete="new-password"
            value={values.confirm}
            error={errors.confirm}
            onChange={(e) => set('confirm')(e.currentTarget.value)}
          />
          <Group justify="flex-end">
            <Button type="submit" loading={saving}>
              Đổi mật khẩu
            </Button>
          </Group>
        </Stack>
      </form>
    </Card>
  )
}

/** Taxi drivers register here; the driver area then takes the profile and vehicle (ADR-003 §5.1). */
function DriverCard({ user }: { user: AuthUser }) {
  const { applySession } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function register() {
    setError(null)
    setSaving(true)
    try {
      applySession(await authApi.registerAsDriver())
      navigate('/driver')
    } catch (e) {
      setError(authErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <Stack gap="xs">
        <Title order={3} size="h4">
          Tài xế
        </Title>
        {user.roles.includes('driver') ? (
          <Group>
            <Button component={Link} to="/driver" variant="light">
              Vào khu vực Tài xế
            </Button>
          </Group>
        ) : (
          <>
            <Text size="sm" c="dimmed">
              Chạy taxi cùng nền tảng: đăng ký, nộp hồ sơ và xe để được duyệt.
            </Text>
            {error && <Alert color="red">{error}</Alert>}
            <Group>
              <Button onClick={() => void register()} loading={saving}>
                Đăng ký làm tài xế
              </Button>
            </Group>
          </>
        )}
      </Stack>
    </Card>
  )
}

/** Coach operators apply here; an administrator approves before they can sell trips (task 15). */
function ProviderCard({ user }: { user: AuthUser }) {
  return (
    <Card>
      <Stack gap="xs">
        <Title order={3} size="h4">
          Nhà xe
        </Title>
        {user.roles.includes('provider') ? (
          <Group>
            <Button component={Link} to="/provider" variant="light">
              Vào khu vực Nhà xe
            </Button>
          </Group>
        ) : (
          <>
            <Text size="sm" c="dimmed">
              Bán vé xe khách, limousine trên nền tảng: gửi hồ sơ nhà xe để được duyệt.
            </Text>
            <Group>
              <Button component={Link} to="/provider-application">
                Đăng ký nhà xe
              </Button>
            </Group>
          </>
        )}
      </Stack>
    </Card>
  )
}
