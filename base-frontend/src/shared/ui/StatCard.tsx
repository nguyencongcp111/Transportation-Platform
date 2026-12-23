import { Group, Skeleton, Text } from '@mantine/core'
import type { Icon } from '@tabler/icons-react'
import { Panel } from './Panel'

type StatCardProps = {
  icon: Icon
  label: string
  /** undefined while loading; null when the number could not be loaded. */
  value: string | null | undefined
  note: string
}

export function StatCard({ icon: StatIcon, label, value, note }: StatCardProps) {
  return (
    <Panel px={18} py={16}>
      <Group gap={8} wrap="nowrap" c="dimmed">
        <StatIcon size={18} stroke={1.6} color="var(--mantine-color-brand-8)" aria-hidden />
        <Text size="13px" lh={1.4} fw={600}>
          {label}
        </Text>
      </Group>
      <Group gap={8} align="baseline" mt={4}>
        {value === undefined ? (
          <Skeleton width={72} height={36} />
        ) : (
          <Text fz={30} fw={700} lh={1.2}>
            {value ?? '—'}
          </Text>
        )}
        {value != null && (
          <Text size="13px" c="dimmed">
            {note}
          </Text>
        )}
      </Group>
    </Panel>
  )
}
