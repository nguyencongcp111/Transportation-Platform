import { Stack, Text, ThemeIcon } from '@mantine/core'
import type { Icon } from '@tabler/icons-react'
import type { ReactNode } from 'react'

type EmptyStateProps = {
  title: string
  description?: string
  icon?: Icon
  action?: ReactNode
}

export function EmptyState({ title, description, icon: StateIcon, action }: EmptyStateProps) {
  return (
    <Stack align="center" gap="xs" py="xl" ta="center">
      {StateIcon && (
        <ThemeIcon variant="light" size={64} radius="xl" mb="xs">
          <StateIcon size={28} stroke={1.6} aria-hidden />
        </ThemeIcon>
      )}
      <Text fw={600} size="lg">
        {title}
      </Text>
      {description && <Text c="dimmed">{description}</Text>}
      {action}
    </Stack>
  )
}
