import { IconSteeringWheel } from '@tabler/icons-react'
import { EmptyState } from '@/shared/ui'

export function DriverHomePage() {
  return (
    <EmptyState
      icon={<IconSteeringWheel size={40} stroke={1.4} />}
      title="Chưa có chuyến nào"
      description="Danh sách cuốc xe và hành trình sẽ có ở phase Taxi."
    />
  )
}
