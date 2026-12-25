import { AppShell, Burger, Group, NavLink, Title } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { IconLayoutDashboard } from '@tabler/icons-react'
import { Link, Outlet, useLocation } from 'react-router'
import { roleLabel } from '@/shared/auth'
import { AccountMenu, AreaSwitcher } from '@/shared/ui'

const navItems = [{ label: 'Tổng quan', to: '/support', icon: IconLayoutDashboard }]

// Support operations: sidebar now, ticket queue | detail/chat split view later.
export function SupportLayout() {
  const [opened, { toggle, close }] = useDisclosure()
  const { pathname } = useLocation()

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
              {roleLabel.supporter}
            </Title>
          </Group>
          <Group gap="sm" wrap="nowrap">
            <AreaSwitcher />
            <AccountMenu compactOnPhone />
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
            active={pathname === to}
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
