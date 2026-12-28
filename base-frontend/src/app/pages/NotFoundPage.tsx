import { Button } from '@mantine/core'
import { Link } from 'react-router'
import { MessagePage } from './MessagePage'

export function NotFoundPage() {
  return (
    <MessagePage title="Không tìm thấy trang">
      <p>Đường dẫn không tồn tại hoặc đã được thay đổi.</p>
      <Button component={Link} to="/">
        Về trang chủ
      </Button>
    </MessagePage>
  )
}
