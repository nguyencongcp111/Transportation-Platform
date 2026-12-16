import { Button, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <Stack align="center" justify="center" mih="100dvh" p="md" ta="center">
      <Title order={1} size="h2">
        Không tìm thấy trang
      </Title>
      <Text c="dimmed">Đường dẫn không tồn tại hoặc đã được thay đổi.</Text>
      <Button component={Link} to="/" variant="light">
        Về trang chủ
      </Button>
    </Stack>
  )
}
