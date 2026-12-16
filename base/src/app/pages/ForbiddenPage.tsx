import { Button, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'

export function ForbiddenPage() {
  return (
    <Stack align="center" justify="center" mih="100dvh" p="md" ta="center">
      <Title order={1} size="h2">
        Không có quyền truy cập
      </Title>
      <Text c="dimmed">Tài khoản hiện tại không được phép xem khu vực này.</Text>
      <Button component={Link} to="/login" variant="light">
        Đăng nhập bằng vai trò khác
      </Button>
    </Stack>
  )
}
