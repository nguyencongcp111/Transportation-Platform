import { Button, Group, Title } from '@mantine/core'
import { Link, Outlet } from 'react-router'
import { roleLabel } from '@/shared/auth'
import { AccountMenu, AreaSwitcher } from '@/shared/ui'
import classes from './DriverLayout.module.css'

// Mobile-first operational UI: full screen, no sidebar; availability lives on the driver home page.
export function DriverLayout() {
  return (
    <div className={classes.root}>
      <header className={classes.topBar}>
        <Title order={2} size="h4">
          {roleLabel.driver}
        </Title>
        <Group gap="sm" wrap="nowrap">
          <AreaSwitcher />
          <AccountMenu />
        </Group>
      </header>

      <nav className={classes.nav} aria-label="Điều hướng tài xế">
        <Button component={Link} to="/driver" variant="subtle" size="xs">
          Trang chính
        </Button>
        <Button component={Link} to="/driver/profile" variant="subtle" size="xs">
          Hồ sơ & xe
        </Button>
      </nav>

      <main className={classes.main}>
        <Outlet />
      </main>
    </div>
  )
}
