import { Alert, Button, PasswordInput, Stack, TextInput } from '@mantine/core'
import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { safeRedirect } from '@/app/safeRedirect'
import { authErrorMessage, primaryRole, roleHomePath, useAuth } from '@/shared/auth'
import { usePageTitle } from '@/shared/lib/usePageTitle'
import { AuthLayout } from './AuthLayout'
import classes from './AuthLayout.module.css'
import { emailError } from './authFormRules'
import { pendingSeatCodes } from './pendingSeats'

export function LoginPage() {
  usePageTitle('Đăng nhập')
  const { login } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [missing, setMissing] = useState<{ email?: string; password?: string }>({})
  const emailInput = useRef<HTMLInputElement>(null)
  const passwordInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const redirectTo = searchParams.get('redirectTo')
  const seats = pendingSeatCodes(redirectTo)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    // Only what is empty: whether the address is right is for the server to say.
    const next = {
      email: email.trim() ? undefined : (emailError(email) ?? undefined),
      password: password ? undefined : 'Vui lòng nhập mật khẩu.',
    }
    setMissing(next)
    if (next.email) return emailInput.current?.focus()
    if (next.password) return passwordInput.current?.focus()
    setSubmitting(true)
    try {
      const user = await login(email, password)
      navigate(safeRedirect(redirectTo, roleHomePath[primaryRole(user.roles)]), { replace: true })
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Đăng nhập"
      intro={seats.length ? `Đăng nhập để giữ ghế ${seats.join(', ')}.` : 'Đăng nhập để tiếp tục.'}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <TextInput
            ref={emailInput}
            error={missing.email}
            label="Email"
            type="email"
            autoComplete="email"
            required
            withAsterisk={false}
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
          <PasswordInput
            ref={passwordInput}
            error={missing.password}
            label="Mật khẩu"
            autoComplete="current-password"
            required
            withAsterisk={false}
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
          />
          <Button type="submit" loading={submitting}>
            Đăng nhập
          </Button>
          <p className={classes.switch}>
            Chưa có tài khoản?{' '}
            <Link
              to={
                redirectTo ? `/register?redirectTo=${encodeURIComponent(redirectTo)}` : '/register'
              }
            >
              Đăng ký
            </Link>
          </p>
        </Stack>
      </form>
    </AuthLayout>
  )
}
