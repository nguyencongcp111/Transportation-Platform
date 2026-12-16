import { Alert, Button, Container, PasswordInput, Stack, TextInput, Title } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { safeRedirect } from '@/app/safeRedirect'
import { getErrorMessage } from '@/shared/api/ApiError'
import { primaryRole, roleHomePath, useAuth } from '@/shared/auth'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const user = await login(email, password)
      const home = roleHomePath[primaryRole(user.roles)]
      navigate(safeRedirect(searchParams.get('redirectTo'), home), { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Container size="xs" py="xl">
      <form onSubmit={handleSubmit} noValidate>
        <Stack>
          <Title order={1} size="h2">
            Đăng nhập
          </Title>
          {error && <Alert color="red">{error}</Alert>}
          <TextInput
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
          <PasswordInput
            label="Mật khẩu"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
          />
          <Button type="submit" loading={submitting}>
            Đăng nhập
          </Button>
        </Stack>
      </form>
    </Container>
  )
}
