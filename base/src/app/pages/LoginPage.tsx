import { Alert, Button, Container, Stack, Title } from '@mantine/core'
import { useNavigate, useSearchParams } from 'react-router'
import { roleHomePath, roleLabel, ROLES, useAuth, type Role } from '@/shared/auth'
import { safeRedirect } from '@/app/safeRedirect'

// Mock sign-in for development and testing only. Not a security mechanism.
export function LoginPage() {
  const { signInAs, mockAuthEnabled } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  function handleSignIn(role: Role) {
    signInAs(role)
    navigate(safeRedirect(searchParams.get('redirectTo'), roleHomePath[role]), { replace: true })
  }

  return (
    <Container size="xs" py="xl">
      <Stack>
        <Title order={1} size="h2">
          Đăng nhập (giả lập)
        </Title>
        {!mockAuthEnabled ? (
          <Alert color="gray">Đăng nhập giả lập đã bị tắt ở bản build này.</Alert>
        ) : (
          <>
            <Alert color="yellow">
              Chỉ dùng cho phát triển và kiểm thử. Đây không phải cơ chế bảo mật.
            </Alert>
            {ROLES.map((role) => (
              <Button key={role} variant="default" size="md" onClick={() => handleSignIn(role)}>
                {roleLabel[role]}
              </Button>
            ))}
          </>
        )}
      </Stack>
    </Container>
  )
}
