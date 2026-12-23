import { Group, Table, Text, Title } from '@mantine/core'
import { formatNumber } from '@/shared/lib/format'
import { donutShares } from './donut'
import { Panel } from './Panel'
import classes from './DonutChart.module.css'

export type DonutSegment = { label: string; value: number; color: string }

type DonutChartProps = {
  title: string
  /** Under the total, e.g. "chuyến". */
  unit: string
  statusLabel: string
  countLabel: string
  segments: DonutSegment[]
}

const SIZE = 248
const WIDTH = 42
const RADIUS = (SIZE - WIDTH) / 2
const LENGTH = 2 * Math.PI * RADIUS
const GAP = 2

/** Parts of a whole. The table next to it carries every number, so the drawing is decorative for screen readers. */
export function DonutChart({ title, unit, statusLabel, countLabel, segments }: DonutChartProps) {
  const shares = donutShares(segments.map((s) => s.value))
  const total = segments.reduce((sum, s) => sum + s.value, 0)
  const parts = segments
    .map((segment, i) => ({
      ...segment,
      ...shares[i],
      start: shares.slice(0, i).reduce((sum, s) => sum + s.fraction, 0),
    }))
    .filter((part) => part.value > 0)
  const gap = parts.length > 1 ? GAP : 0
  const ring = { cx: SIZE / 2, cy: SIZE / 2, r: RADIUS, fill: 'none', strokeWidth: WIDTH }

  return (
    <Panel className={classes.panel}>
      <Title order={2} fz={16} fw={600}>
        {title}
      </Title>
      <div className={classes.body}>
        <div className={classes.chart}>
          <svg className={classes.svg} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden>
            {parts.length === 0 && <circle {...ring} stroke="#E9E3E4" />}
            {parts.map((part) => {
              const visible = Math.max(part.fraction * LENGTH - gap, 1)
              return (
                <circle
                  key={part.label}
                  {...ring}
                  data-segment={part.label}
                  stroke={part.color}
                  strokeDasharray={`${visible} ${LENGTH - visible}`}
                  strokeDashoffset={-(part.start * LENGTH + gap / 2)}
                >
                  <title>{`${part.label}: ${formatNumber(part.value)} ${unit} (${part.percent})`}</title>
                </circle>
              )
            })}
          </svg>
          <div className={classes.total}>
            <Text fz={38} fw={700} lh={1.1}>
              {formatNumber(total)}
            </Text>
            <Text size="sm" c="dimmed">
              {unit}
            </Text>
          </div>
        </div>
        <Table className={classes.legend} w="auto" aria-label={title}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{statusLabel}</Table.Th>
              <Table.Th>{countLabel}</Table.Th>
              <Table.Th>Tỉ lệ</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {segments.map((segment, i) => (
              <Table.Tr key={segment.label}>
                <Table.Td>
                  <Group gap={12} wrap="nowrap">
                    <span className={classes.swatch} style={{ background: segment.color }} />
                    {segment.label}
                  </Group>
                </Table.Td>
                <Table.Td fw={600}>{formatNumber(segment.value)}</Table.Td>
                <Table.Td fw={600}>{shares[i].percent}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </div>
    </Panel>
  )
}
