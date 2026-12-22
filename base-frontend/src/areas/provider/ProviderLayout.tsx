import { AppShell, Burger, Button, Group, NavLink, Text, Title } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import {
  IconArmchair,
  IconBus,
  IconCalendarEvent,
  IconLayoutDashboard,
  IconRoute,
  IconSettings,
} from '@tabler/icons-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { roleLabel, useAuth } from '@/shared/auth'
import { AreaSwitcher } from '@/shared/ui'

const navItems = [
  { label: 'Tổng quan', to: '/provider', icon: IconLayoutDashboard },
  { label: 'Chuyến xe', to: '/provider/trips', icon: IconCalendarEvent },
  { label: 'Tuyến đường', to: '/provider/routes', icon: IconRoute },
  { label: 'Xe', to: '/provider/vehicles', icon: IconBus },
  { label: 'Sơ đồ ghế', to: '/provider/seat-layouts', icon: IconArmchair },
  { label: 'Hạng ghế & loại xe', to: '/provider/fleet', icon: IconSettings },
]

// Enterprise dashboard: sidebar for routes, trips, seats, bookings and revenue.
export function ProviderLayout() {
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
              {roleLabel.provider}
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
            active={to === '/provider' ? pathname === to : pathname.startsWith(to)}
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
