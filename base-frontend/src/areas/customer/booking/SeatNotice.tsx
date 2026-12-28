import { Alert } from '@mantine/core'
import type { Notice } from './picking'

const COLORS: Record<Notice['kind'], string> = {
  lost: 'yellow',
  limit: 'blue',
  expired: 'yellow',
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
    case 'error':
      return notice.text
  }
}

/** A message about the customer's seats, shown on the seat map itself (U6). */
export function SeatNotice({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  return (
    <Alert
      color={COLORS[notice.kind]}
      variant="light"
      withCloseButton
      closeButtonLabel="Đóng thông báo"
      onClose={onClose}
    >
      {textOf(notice)}
    </Alert>
  )
}
