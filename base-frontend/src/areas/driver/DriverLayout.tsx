import { Button, Group, Text, Title } from '@mantine/core'
import { Outlet, useNavigate } from 'react-router'
import { roleLabel, useAuth } from '@/shared/auth'
import { AreaSwitcher } from '@/shared/ui'
import classes from './DriverLayout.module.css'

// Mobile-first operational UI: full screen, no sidebar, big action bar at the bottom.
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

      <main className={classes.main}>
        <Outlet />
      </main>

      <footer className={classes.actionBar}>
        {/* Placeholder: availability logic arrives with the taxi phase. */}
        <Button fullWidth size="xl" disabled>
          Sẵn sàng nhận chuyến (sắp có)
        </Button>
      </footer>
    </div>
  )
}
