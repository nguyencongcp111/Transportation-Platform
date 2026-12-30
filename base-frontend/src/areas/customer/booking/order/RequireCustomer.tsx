import { Button } from '@mantine/core'
import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { useAuth, type AuthUser } from '@/shared/auth'
import { EmptyState } from '@/shared/ui'
import { SeatPageSkeleton } from '@/areas/customer/booking/SeatPageSkeleton'

/** Pages about a customer's own booking. Signing in comes back to the same address. */
export function RequireCustomer({
  children,
  loading = <SeatPageSkeleton label="Đang tải" withHeader />,
}: {
  children: (user: AuthUser) => ReactNode
  /** Shown while the session is being restored; the outline of a booking step unless the page has its own. */
  loading?: ReactNode
}) {
  const { status, user } = useAuth()
  const { pathname, search } = useLocation()

  if (status === 'loading') return loading
  if (!user) {
    return <Navigate replace to={`/login?redirectTo=${encodeURIComponent(pathname + search)}`} />
  }
  if (!user.roles.includes('customer')) {
    return (
      <EmptyState
        title="Trang này dành cho khách hàng"
        titleOrder={1}
        description="Hãy đăng nhập bằng tài khoản khách hàng để đặt vé."
        action={
          <Button component={Link} to="/" variant="default">
            Về trang chủ
          </Button>
        }
      />
    )
  }
  return children(user)
}
