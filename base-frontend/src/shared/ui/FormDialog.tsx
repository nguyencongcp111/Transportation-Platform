import { Modal, type ModalProps } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { useEffect, useState, type ReactNode } from 'react'

type FormDialogProps = {
  title: string
  size?: ModalProps['size']
  onClose: () => void
  children: ReactNode
}

/**
 * A dialog that is open for as long as it is mounted, so it can be a route of its own. A click outside does not
 * close it: that would throw away what was typed.
 */
export function FormDialog({ title, size = 'lg', onClose, children }: FormDialogProps) {
  const isPhone = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false })
  // Mantine gives the focus back when `opened` turns false; here the dialog is unmounted instead.
  const [opener] = useState(() => document.activeElement)
  useEffect(
    () => () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    },
    [opener],
  )

  return (
    <Modal
      opened
      onClose={onClose}
      title={title}
      size={size}
      fullScreen={isPhone}
      radius={isPhone ? 0 : 16}
      closeOnClickOutside={false}
      closeButtonProps={{ 'aria-label': 'Đóng' }}
      styles={{ title: { fontSize: 20, fontWeight: 700 } }}
    >
      {children}
    </Modal>
  )
}
