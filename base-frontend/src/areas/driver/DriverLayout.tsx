import { Button, Group, Text, Title } from '@mantine/core'
import { Link, Outlet, useNavigate } from 'react-router'
import { roleLabel, useAuth } from '@/shared/auth'
import { AreaSwitcher } from '@/shared/ui'
import classes from './DriverLayout.module.css'

// Mobile-first operational UI: full screen, no sidebar; availability lives on the driver home page.
export function DriverLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleSignOut() {
    await logout()
    navigate('/login')
  }

  return (
    <div className={classes.root}>
      <header className={classes.topBar}>
        <Title order={2} size="h4">
          {roleLabel.driver}
        </Title>
        <Group gap="sm" wrap="nowrap">
          <AreaSwitcher />
          <Text size="sm" truncate>
            {user?.fullName}
          </Text>
          <Button variant="default" size="xs" onClick={handleSignOut}>
            Đăng xuất
          </Button>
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
