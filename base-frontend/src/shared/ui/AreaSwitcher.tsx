import { Button, Menu } from '@mantine/core'
import { IconArrowsExchange } from '@tabler/icons-react'
import { Link } from 'react-router'
import { roleHomePath, roleLabel, ROLES, useAuth } from '@/shared/auth'

/** Lets a user with several roles move between their areas. Hidden for single-role users. */
export function AreaSwitcher({ onDark = false }: { onDark?: boolean }) {
  const { user } = useAuth()
  const roles = ROLES.filter((role) => user?.roles.includes(role))
  if (roles.length < 2) return null

  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <Button
          variant={onDark ? 'transparent' : 'subtle'}
          c={onDark ? 'white' : undefined}
          size="xs"
          aria-label="Chuyển khu vực"
          leftSection={<IconArrowsExchange size={16} stroke={1.6} />}
        >
          Khu vực
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {roles.map((role) => (
          <Menu.Item key={role} component={Link} to={roleHomePath[role]}>
            {roleLabel[role]}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  )
}
