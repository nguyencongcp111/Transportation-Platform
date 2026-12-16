import { Button, Card, Group, Text } from '@mantine/core'
import { Link } from 'react-router'
import { useAuth } from '@/shared/auth'
import { PageHeader } from '@/shared/ui'

export function CustomerAccountPage() {
  const { user, logout } = useAuth()

  return (
    <>
      <PageHeader title="Tài khoản" />
      <Card>
        {user ? (
          <Group justify="space-between">
            <Text fw={600}>{user.fullName}</Text>
            <Button variant="light" onClick={() => void logout()}>
              Đăng xuất
            </Button>
          </Group>
        ) : (
          <Button component={Link} to="/login?redirectTo=%2Faccount">
            Đăng nhập
          </Button>
        )}
      </Card>
    </>
  )
}
