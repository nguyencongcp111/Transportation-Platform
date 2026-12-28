import { Button, PasswordInput, TextInput } from '@mantine/core'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  authApi,
  authErrorMessage,
  hasErrorCode,
  passwordError,
  useAuth,
  type AuthUser,
} from '@/shared/auth'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { Message } from '@/areas/customer/message/Message'
import classes from './accountPages.module.css'

const PHONE = /^0\d{9,10}$/

export function CustomerAccountPage() {
  usePageTitle('Tài khoản')
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) {
    return (
      <div className={classes.page}>
        <h1 className={classes.title}>Tài khoản</h1>
        <div>
          <Button component={Link} to="/login?redirectTo=%2Faccount">
            Đăng nhập
          </Button>
        </div>
      </div>
    )
  }

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <div className={classes.page}>
      <div className={classes.head}>
        <h1 className={classes.title}>Tài khoản</h1>
        <Button variant="default" onClick={handleLogout}>
          Đăng xuất
        </Button>
      </div>
      <div className={classes.forms}>
        <ProfileCard key={user.id} user={user} />
        <PasswordCard />
      </div>
      <section aria-labelledby="partners">
        <h2 id="partners" className={classes.sectionTitle}>
          Hợp tác với chúng tôi
        </h2>
        <DriverRow user={user} />
        <ProviderRow user={user} />
      </section>
    </div>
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
    <div className={classes.card}>
      <form onSubmit={handleSubmit} noValidate className={classes.fields}>
        <h2 className={classes.sectionTitle}>Hồ sơ</h2>
        <p className={classes.email}>{user.email}</p>
        {result && <Message tone={result.ok ? 'success' : 'error'}>{result.message}</Message>}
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
        <Button type="submit" variant="filled" loading={saving} className={classes.submit}>
          Lưu thay đổi
        </Button>
      </form>
    </div>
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
    <div className={classes.card}>
      <form onSubmit={handleSubmit} noValidate className={classes.fields}>
        <h2 className={classes.sectionTitle}>Đổi mật khẩu</h2>
        {result && <Message tone={result.ok ? 'success' : 'error'}>{result.message}</Message>}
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
        <Button type="submit" variant="default" loading={saving} className={classes.submit}>
          Đổi mật khẩu
        </Button>
      </form>
    </div>
  )
}

/** One way to work with the platform: what it is, and the button that starts it or opens its area. */
function PartnerRow({
  title,
  description,
  error,
  children,
}: {
  title: string
  /** Not needed once the user has that role. */
  description?: string
  error?: string | null
  children: ReactNode
}) {
  return (
    <div className={classes.partner}>
      <div className={classes.partnerText}>
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>
      {children}
      {error && (
        <div className={classes.partnerError}>
          <Message tone="error">{error}</Message>
        </div>
      )}
    </div>
  )
}

/** Taxi drivers register here; the driver area then takes the profile and vehicle (ADR-003 §5.1). */
function DriverRow({ user }: { user: AuthUser }) {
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

  if (user.roles.includes('driver')) {
    return (
      <PartnerRow title="Tài xế">
        <Button component={Link} to="/driver" variant="default">
          Vào khu vực Tài xế
        </Button>
      </PartnerRow>
    )
  }
  return (
    <PartnerRow
      title="Tài xế"
      description="Chạy taxi cùng nền tảng: đăng ký, nộp hồ sơ và xe để được duyệt."
      error={error}
    >
      <Button variant="default" onClick={() => void register()} loading={saving}>
        Đăng ký làm tài xế
      </Button>
    </PartnerRow>
  )
}

/** Coach operators apply here; an administrator approves before they can sell trips (task 15). */
function ProviderRow({ user }: { user: AuthUser }) {
  if (user.roles.includes('provider')) {
    return (
      <PartnerRow title="Nhà xe">
        <Button component={Link} to="/provider" variant="default">
          Vào khu vực Nhà xe
        </Button>
      </PartnerRow>
    )
  }
  return (
    <PartnerRow
      title="Nhà xe"
      description="Bán vé xe khách, limousine trên nền tảng: gửi hồ sơ nhà xe để được duyệt."
    >
      <Button component={Link} to="/provider-application" variant="default">
        Đăng ký nhà xe
      </Button>
    </PartnerRow>
  )
}
