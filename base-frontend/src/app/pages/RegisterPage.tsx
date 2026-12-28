import { Alert, Button, PasswordInput, Stack, TextInput } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { safeRedirect } from '@/app/safeRedirect'
import {
  authErrorMessage,
  hasErrorCode,
  invalidFields,
  primaryRole,
  roleHomePath,
  useAuth,
} from '@/shared/auth'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { AuthLayout } from './AuthLayout'
import classes from './AuthLayout.module.css'
import { emailError, fullNameError, passwordError } from './authFormRules'
import { pendingSeatCodes } from './pendingSeats'

type Field = 'fullName' | 'email' | 'password' | 'confirm'
type Errors = Partial<Record<Field, string>>

const SERVER_FIELD_MESSAGE: Record<string, string> = {
  fullName: 'Họ và tên không hợp lệ.',
  email: 'Email không hợp lệ.',
  password: 'Mật khẩu không hợp lệ.',
}

export function RegisterPage() {
  usePageTitle('Đăng ký')
  const { register } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [values, setValues] = useState({ fullName: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const redirectTo = searchParams.get('redirectTo')
  const seats = pendingSeatCodes(redirectTo)

  const set = (field: Field) => (value: string) => setValues((v) => ({ ...v, [field]: value }))

  function validate(): Errors {
    const next: Errors = {}
    const fullName = fullNameError(values.fullName)
    const email = emailError(values.email)
    const password = passwordError(values.password)
    if (fullName) next.fullName = fullName
    if (email) next.email = email
    if (password) next.password = password
    if (values.confirm !== values.password) next.confirm = 'Mật khẩu nhập lại không khớp.'
    return next
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    const clientErrors = validate()
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length > 0) return

    setSubmitting(true)
    try {
      const user = await register({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
      })
      const home = roleHomePath[primaryRole(user.roles)]
      navigate(safeRedirect(redirectTo, home), { replace: true })
    } catch (err) {
      if (hasErrorCode(err, 'EMAIL_ALREADY_EXISTS')) {
        setErrors({ email: authErrorMessage(err) })
      } else if (invalidFields(err).length > 0) {
        setErrors(
          Object.fromEntries(
            invalidFields(err).map((f) => [f, SERVER_FIELD_MESSAGE[f] ?? 'Không hợp lệ.']),
          ),
        )
      } else {
        setFormError(authErrorMessage(err))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Đăng ký"
      intro={seats.length ? `Đăng ký để giữ ghế ${seats.join(', ')}.` : undefined}
      phonePicture={false}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Stack>
          {formError && <Alert color="red">{formError}</Alert>}
          <TextInput
            label="Họ và tên"
            autoComplete="name"
            required
            withAsterisk={false}
            value={values.fullName}
            error={errors.fullName}
            onChange={(e) => set('fullName')(e.currentTarget.value)}
          />
          <TextInput
            label="Email"
            type="email"
            autoComplete="email"
            required
            withAsterisk={false}
            value={values.email}
            error={errors.email}
            onChange={(e) => set('email')(e.currentTarget.value)}
          />
          <PasswordInput
            label="Mật khẩu (ít nhất 8 ký tự)"
            autoComplete="new-password"
            required
            withAsterisk={false}
            value={values.password}
            error={errors.password}
            onChange={(e) => set('password')(e.currentTarget.value)}
          />
          <PasswordInput
            label="Nhập lại mật khẩu"
            autoComplete="new-password"
            required
            withAsterisk={false}
            value={values.confirm}
            error={errors.confirm}
            onChange={(e) => set('confirm')(e.currentTarget.value)}
          />
          <Button type="submit" loading={submitting}>
            Đăng ký
          </Button>
          <p className={classes.switch}>
            Đã có tài khoản?{' '}
            <Link
              to={redirectTo ? `/login?redirectTo=${encodeURIComponent(redirectTo)}` : '/login'}
            >
              Đăng nhập
            </Link>
          </p>
        </Stack>
      </form>
    </AuthLayout>
  )
}
