import { Badge } from '@mantine/core'
import { CATEGORY_LABEL, type VehicleCategory } from './types'

export function CategoryBadge({ category }: { category: VehicleCategory }) {
  return (
    <Badge color={category === 'LIMOUSINE' ? 'yellow' : 'gray'}>{CATEGORY_LABEL[category]}</Badge>
  )
}
