import { AppShell, Burger, Button, Group, NavLink, Text, Title } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import {
  IconBuildingStore,
  IconCash,
  IconLayoutDashboard,
  IconUserCheck,
  IconUsers,
} from '@tabler/icons-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { roleLabel, useAuth } from '@/shared/auth'
import { AreaSwitcher } from '@/shared/ui'

const navItems = [
  { label: 'Tổng quan', to: '/admin', icon: IconLayoutDashboard },
  { label: 'Tài khoản', to: '/admin/users', icon: IconUsers },
  { label: 'Duyệt nhà xe', to: '/admin/providers', icon: IconBuildingStore },
  { label: 'Duyệt tài xế', to: '/admin/drivers', icon: IconUserCheck },
  { label: 'Bảng giá taxi', to: '/admin/taxi-fares', icon: IconCash },
]

// Management UI: sidebar grouped by admin modules (accounts, partners, vouchers, settlement).
export function AdminLayout() {
  const [opened, { toggle, close }] = useDisclosure()
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  async function handleSignOut() {
    await logout()
    navigate('/login')
  }

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 260, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger
              opened={opened}
              onClick={toggle}
              hiddenFrom="sm"
              size="sm"
              aria-label="Mở menu"
            />
            <Title order={2} size="h4">
              {roleLabel.admin}
            </Title>
          </Group>
          <Group gap="sm" wrap="nowrap">
            <AreaSwitcher />
            <Text size="sm" visibleFrom="xs">
              {user?.fullName}
            </Text>
            <Button variant="default" size="xs" onClick={handleSignOut}>
              Đăng xuất
            </Button>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm" aria-label="Điều hướng">
        {navItems.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            component={Link}
            to={to}
            label={label}
            leftSection={<Icon size={18} stroke={1.6} />}
            active={to === '/admin' ? pathname === to : pathname.startsWith(to)}
            onClick={close}
          />
        ))}
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  )
}
