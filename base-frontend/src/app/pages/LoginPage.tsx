import { Alert, Anchor, Button, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { safeRedirect } from '@/app/safeRedirect'
import { authErrorMessage, primaryRole, roleHomePath, useAuth } from '@/shared/auth'
import { AuthLayout } from './AuthLayout'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const redirectTo = searchParams.get('redirectTo')

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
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
    <AuthLayout>
      <form onSubmit={handleSubmit} noValidate>
        <Stack>
          <Title order={1} fz={30}>
            Đăng nhập
          </Title>
          {error && <Alert color="red">{error}</Alert>}
          <TextInput
            label="Email"
            type="email"
            autoComplete="email"
            required
            withAsterisk={false}
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
          <PasswordInput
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
          <Text size="sm" ta="center">
            Chưa có tài khoản?{' '}
            <Anchor
              fw={600}

              component={Link}
              to={
                redirectTo ? `/register?redirectTo=${encodeURIComponent(redirectTo)}` : '/register'
              }
            >
              Đăng ký
            </Anchor>
          </Text>
        </Stack>
      </form>
    </AuthLayout>
  )
}
