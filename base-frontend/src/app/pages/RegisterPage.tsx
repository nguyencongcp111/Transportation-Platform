import { Alert, Anchor, Button, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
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
import { AuthLayout } from './AuthLayout'
import { emailError, fullNameError, passwordError } from './authFormRules'

type Field = 'fullName' | 'email' | 'password' | 'confirm'
type Errors = Partial<Record<Field, string>>

const SERVER_FIELD_MESSAGE: Record<string, string> = {
  fullName: 'Họ và tên không hợp lệ.',
  email: 'Email không hợp lệ.',
  password: 'Mật khẩu không hợp lệ.',
}

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [values, setValues] = useState({ fullName: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const redirectTo = searchParams.get('redirectTo')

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
    <AuthLayout>
      <form onSubmit={handleSubmit} noValidate>
        <Stack>
          <Title order={1} fz={30}>
            Đăng ký
          </Title>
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
            label="Mật khẩu"
            description="Ít nhất 8 ký tự"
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
          <Text size="sm" ta="center">
            Đã có tài khoản?{' '}
            <Anchor
              fw={600}
              component={Link}
              to={redirectTo ? `/login?redirectTo=${encodeURIComponent(redirectTo)}` : '/login'}
            >
              Đăng nhập
            </Anchor>
          </Text>
        </Stack>
      </form>
    </AuthLayout>
  )
}
