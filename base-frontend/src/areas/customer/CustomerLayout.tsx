import { Anchor, Container, Group } from '@mantine/core'
import { IconHome, IconUserCircle } from '@tabler/icons-react'
import { Link, NavLink, Outlet } from 'react-router'
import { AreaSwitcher } from '@/shared/ui'
import classes from './CustomerLayout.module.css'

const navItems = [
  { label: 'Trang chủ', to: '/', icon: IconHome },
  { label: 'Tài khoản', to: '/account', icon: IconUserCircle },
]

// Consumer experience: mobile-first, header + bottom nav on phones, no sidebar.
export function CustomerLayout() {
  return (
    <>
      <header className={classes.header}>
        <Container size="md" w="100%">
          <Group justify="space-between">
            <Link to="/" className={classes.brand}>
              Transportation Platform
            </Link>
            <Group gap="sm">
              <nav className={classes.desktopNav} aria-label="Điều hướng chính">
                {navItems.map((item) => (
                  <Anchor key={item.to} component={NavLink} to={item.to} end>
                    {item.label}
                  </Anchor>
                ))}
              </nav>
              <AreaSwitcher />
            </Group>
          </Group>
        </Container>
      </header>

      <Container size="md" component="main" className={classes.main}>
        <Outlet />
      </Container>

      <nav className={classes.bottomNav} aria-label="Điều hướng dưới">
        {navItems.map(({ label, to, icon: Icon }) => (
          <NavLink key={to} to={to} end className={classes.bottomNavItem}>
            <Icon size={22} stroke={1.6} />
            {label}
          </NavLink>
        ))}
      </nav>
    </>
  )
}
