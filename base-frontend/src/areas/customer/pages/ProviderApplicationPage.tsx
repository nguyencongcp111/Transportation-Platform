import { Button, Skeleton, TextInput } from '@mantine/core'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Message } from '@/areas/customer/message/Message'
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
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { ErrorFallback } from '@/shared/ui'
import classes from './accountPages.module.css'

const STATUS: Record<ProviderStatus, { label: string; tone: string }> = {
  PENDING: { label: 'Chờ duyệt', tone: 'warning' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Bị từ chối', tone: 'error' },
  SUSPENDED: { label: 'Tạm ngừng', tone: 'neutral' },
}

const EMPTY: ProviderApplicationInput = { name: '', taxCode: '', address: '', phone: '', email: '' }

/** A signed-in user applies to sell coach trips as a provider (task 15); an admin then reviews it. */
export function ProviderApplicationPage() {
  usePageTitle('Đăng ký nhà xe')
  const { user } = useAuth()
  const application = useProviderApplication(user !== null)

  if (!user) {
    return (
      <Page>
        <div>
          <Button component={Link} to="/login?redirectTo=%2Fprovider-application">
            Đăng nhập
          </Button>
        </div>
      </Page>
    )
  }
  if (application.isPending) {
    return (
      <Page>
        <div role="status" aria-label="Đang tải hồ sơ" className={classes.fields}>
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} h={66} radius={10} />
          ))}
        </div>
      </Page>
    )
  }
  if (application.isError) {
    return (
      <Page>
        <ErrorFallback
          title="Chưa tải được hồ sơ"
          message={providerErrorMessage(application.error)}
          onRetry={() => void application.refetch()}
        />
      </Page>
    )
  }

  const current = application.data
  return (
    <Page status={current?.status} isNew={current === null}>
      {current?.status === 'APPROVED' || current?.status === 'SUSPENDED' ? (
        <Reviewed application={current} />
      ) : (
        <>
          {current?.status === 'REJECTED' && (
            <Message tone="error">Hồ sơ bị từ chối: {current.rejectionReason}</Message>
          )}
          {current?.status === 'PENDING' && (
            <Message tone="neutral">
              Hồ sơ đang chờ quản trị viên duyệt. Bạn vẫn có thể sửa và gửi lại.
            </Message>
          )}
          <ApplicationForm key={current?.version ?? 'new'} current={current} />
        </>
      )}
    </Page>
  )
}

function Page({
  status,
  isNew,
  children,
}: {
  status?: ProviderStatus
  /** Nothing sent yet: say what this is for. */
  isNew?: boolean
  children: ReactNode
}) {
  return (
    <div className={`${classes.page} ${classes.narrow}`}>
      <div className={classes.head}>
        <h1 className={classes.title}>Đăng ký nhà xe</h1>
        {status && (
          <span className={classes.status} data-tone={STATUS[status].tone}>
            {STATUS[status].label}
          </span>
        )}
        {isNew && <p className={classes.intro}>Gửi hồ sơ nhà xe để được duyệt trước khi bán vé.</p>}
      </div>
      {children}
    </div>
  )
}

/** Approval grants the provider role on the server; a refreshed session carries it (plan P8). */
function Reviewed({ application }: { application: ProviderApplication }) {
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
    return <Message tone="neutral">Nhà xe đang tạm ngừng hoạt động.</Message>
  }
  return (
    <div className={classes.fields}>
      <Message tone="success">Nhà xe đã được duyệt.</Message>
      {error && <Message tone="error">{error}</Message>}
      <div>
        <Button onClick={() => void enterProviderArea()} loading={busy}>
          Vào khu vực Nhà xe
        </Button>
      </div>
    </div>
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
    <div className={classes.card}>
      <form onSubmit={handleSubmit} noValidate className={classes.fields}>
        {failure && <Message tone="error">{failure}</Message>}
        {field('name', 'Tên nhà xe')}
        {field('taxCode', 'Mã số thuế')}
        {field('address', 'Địa chỉ')}
        {field('phone', 'Số điện thoại liên hệ', 'tel')}
        {field('email', 'Email liên hệ', 'email')}
        <Button type="submit" loading={saving} className={classes.submit}>
          {action}
        </Button>
      </form>
    </div>
  )
}
