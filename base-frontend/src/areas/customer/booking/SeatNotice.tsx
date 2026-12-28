import { Alert, Button, Group } from '@mantine/core'
import type { Notice } from './picking'

const COLORS: Record<Notice['kind'], string> = {
  lost: 'yellow',
  limit: 'blue',
  expired: 'yellow',
  signedOut: 'yellow',
  error: 'red',
}

function textOf(notice: Notice): string {
  switch (notice.kind) {
    case 'lost':
      return `Ghế ${notice.codes.join(', ')} vừa có người giữ, vui lòng chọn ghế khác.`
    case 'limit':
      return `Mỗi đơn tối đa ${notice.max} ghế.`
    case 'expired':
      return 'Hết thời gian giữ chỗ, vui lòng chọn lại ghế.'
    case 'signedOut':
      return 'Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục với các ghế bạn đang giữ.'
    case 'error':
      return notice.text
  }
}

/** A message about the customer's seats, shown on the seat map itself (U6). */
export function SeatNotice({
  notice,
  onClose,
  onSignIn,
}: {
  notice: Notice
  onClose: () => void
  onSignIn: () => void
}) {
  return (
    <Alert
      color={COLORS[notice.kind]}
      variant="light"
      withCloseButton
      closeButtonLabel="Đóng thông báo"
      onClose={onClose}
    >
      {notice.kind === 'signedOut' ? (
        <Group justify="space-between" gap="xs">
          {textOf(notice)}
          <Button size="xs" onClick={onSignIn}>
            Đăng nhập lại
          </Button>
        </Group>
      ) : (
        textOf(notice)
      )}
    </Alert>
  )
}
