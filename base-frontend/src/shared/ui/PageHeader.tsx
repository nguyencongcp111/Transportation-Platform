import { Group, Stack, Text, Title, type MantineSpacing } from '@mantine/core'
import type { ReactNode } from 'react'

type PageHeaderProps = {
  title: string
  description?: string
  actions?: ReactNode
  /** Space below; a PageFrame keeps its own. */
  mb?: MantineSpacing
}

export function PageHeader({ title, description, actions, mb = 'lg' }: PageHeaderProps) {
  return (
    <Group justify="space-between" align="flex-start" mb={mb} wrap="wrap">
      <Stack gap={4}>
        <Title order={1} size="h2">
          {title}
        </Title>
        {description && <Text c="dimmed">{description}</Text>}
      </Stack>
      {actions && <Group gap="sm">{actions}</Group>}
    </Group>
  )
}
