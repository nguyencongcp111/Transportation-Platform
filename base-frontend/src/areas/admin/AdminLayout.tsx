import {
  IconBuildingStore,
  IconCash,
  IconLayoutDashboard,
  IconUserCheck,
  IconUsers,
} from '@tabler/icons-react'
import { roleLabel } from '@/shared/auth'
import { DashboardShell } from '@/shared/ui'

const navItems = [
  { label: 'Tổng quan', to: '/admin', icon: IconLayoutDashboard },
  { label: 'Tài khoản', to: '/admin/users', icon: IconUsers },
  { label: 'Duyệt nhà xe', to: '/admin/providers', icon: IconBuildingStore },
  { label: 'Duyệt tài xế', to: '/admin/drivers', icon: IconUserCheck },
  { label: 'Bảng giá taxi', to: '/admin/taxi-fares', icon: IconCash },
]

// Management UI: sidebar grouped by admin modules (accounts, partners, vouchers, settlement).
export function AdminLayout() {
  return <DashboardShell title={roleLabel.admin} homePath="/admin" navItems={navItems} />
}
