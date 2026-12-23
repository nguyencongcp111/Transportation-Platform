import {
  ActionIcon,
  AppShell,
  Burger,
  Button,
  Group,
  NavLink,
  Text,
  Title,
  Tooltip,
} from '@mantine/core'
import { useDisclosure, useLocalStorage } from '@mantine/hooks'
import {
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  type Icon,
} from '@tabler/icons-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '@/shared/auth'
import { AreaSwitcher } from './AreaSwitcher'
import classes from './DashboardShell.module.css'

type DashboardShellProps = {
  title: string
  /** The overview page; every other item also matches the pages below it. */
  homePath: string
  navItems: { label: string; to: string; icon: Icon }[]
}

/** The management frame: sidebar on the left, one translucent block with the page over the brand background. */
export function DashboardShell({ title, homePath, navItems }: DashboardShellProps) {
  const [menuOpen, { toggle, close }] = useDisclosure()
  const [collapsed, setCollapsed] = useLocalStorage({
    key: 'tp.sidebar.collapsed',
    defaultValue: false,
    getInitialValueInEffect: false,
  })
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  async function handleSignOut() {
    await logout()
    navigate('/login')
  }

  const ToggleIcon = collapsed ? IconLayoutSidebarLeftExpand : IconLayoutSidebarLeftCollapse
  const isActive = (to: string) => (to === homePath ? pathname === to : pathname.startsWith(to))

  return (
    <AppShell
      layout="alt"
      header={{ height: { base: 56, sm: 'max(56px, 8.67dvh)' } }}
      navbar={{ width: collapsed ? 72 : 260, breakpoint: 'sm', collapsed: { mobile: !menuOpen } }}
    >
      <AppShell.Navbar
        className={classes.sidebar}
        data-collapsed={collapsed || undefined}
        withBorder={false}
        aria-label="Điều hướng"
      >
        <div className={classes.sidebarPattern} aria-hidden />
        <div className={classes.sidebarHead}>
          <Title order={2} className={classes.sidebarTitle}>
            {title}
          </Title>
          <ActionIcon
            variant="subtle"
            size="lg"
            visibleFrom="sm"
            aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            onClick={() => setCollapsed(!collapsed)}
          >
            <ToggleIcon size={22} stroke={1.6} />
          </ActionIcon>
          <Burger opened onClick={toggle} hiddenFrom="sm" size="sm" aria-label="Đóng menu" />
        </div>
        <div className={classes.nav}>
          {navItems.map(({ label, to, icon: ItemIcon }) => (
            <Tooltip key={to} label={label} position="right" disabled={!collapsed}>
              <NavLink
                component={Link}
                to={to}
                label={label}
                aria-label={label}
                aria-current={isActive(to) ? 'page' : undefined}
                active={isActive(to)}
                leftSection={<ItemIcon size={20} stroke={1.6} />}
                classNames={{
                  root: classes.item,
                  label: classes.itemLabel,
                  body: classes.itemBody,
                }}
                onClick={close}
              />
            </Tooltip>
          ))}
        </div>
      </AppShell.Navbar>

      <AppShell.Header className={classes.header} withBorder={false}>
        <Group className={classes.topBar} justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap" hiddenFrom="sm">
            <Burger
              opened={menuOpen}
              onClick={toggle}
              size="sm"
              color="white"
              aria-label="Mở menu"
            />
            <Text fw={700}>{title}</Text>
          </Group>
          <Group gap="md" wrap="nowrap" ml="auto">
            <AreaSwitcher onDark />
            <Text size="sm" visibleFrom="xs">
              {user?.fullName}
            </Text>
            <Button variant="default" size="xs" onClick={handleSignOut}>
              Đăng xuất
            </Button>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Main className={classes.main}>
        <div className={classes.backdrop} aria-hidden>
          <div className={classes.pattern} />
        </div>
        <div className={classes.content}>
          <Outlet />
        </div>
      </AppShell.Main>
    </AppShell>
  )
}
