import { Alert } from '@mantine/core'
import type { ReactNode } from 'react'
import classes from './Message.module.css'

/** One line about what just happened, read out when it appears. */
export function Message({
  tone,
  onClose,
  children,
}: {
  tone: 'success' | 'warning' | 'error' | 'neutral'
  /** Shows a close button. */
  onClose?: () => void
  children: ReactNode
}) {
  return (
    <Alert
      data-tone={tone}
      classNames={{ root: classes.root, message: classes.message, closeButton: classes.close }}
      withCloseButton={onClose !== undefined}
      closeButtonLabel="Đóng thông báo"
      onClose={onClose}
    >
      {children}
    </Alert>
  )
}
