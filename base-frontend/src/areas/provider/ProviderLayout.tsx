import {
  IconArmchair,
  IconBus,
  IconCalendarEvent,
  IconLayoutDashboard,
  IconRoute,
  IconSettings,
} from '@tabler/icons-react'
import { roleLabel } from '@/shared/auth'
import { DashboardShell } from '@/shared/ui'

const navItems = [
  { label: 'Tổng quan', to: '/provider', icon: IconLayoutDashboard },
  { label: 'Chuyến xe', to: '/provider/trips', icon: IconCalendarEvent },
  { label: 'Tuyến đường', to: '/provider/routes', icon: IconRoute },
  { label: 'Xe', to: '/provider/vehicles', icon: IconBus },
  { label: 'Sơ đồ ghế', to: '/provider/seat-layouts', icon: IconArmchair },
  { label: 'Hạng ghế & Loại xe', to: '/provider/fleet', icon: IconSettings },
]

// Enterprise dashboard: sidebar for routes, trips, seats, bookings and revenue.
export function ProviderLayout() {
  return <DashboardShell title={roleLabel.provider} homePath="/provider" navItems={navItems} />
}
