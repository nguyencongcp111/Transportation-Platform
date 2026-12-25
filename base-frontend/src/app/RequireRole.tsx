// Client-side guard: it only decides which UI to show. It is NOT security;
// the backend must always check permissions on every request.
import { Navigate, Outlet, useLocation } from 'react-router'
import { hasAnyRole, primaryRole, roleHomePath, useAuth, type Role } from '@/shared/auth'
import { FullPageLoader } from '@/shared/ui'

export function RequireRole({ allow }: { allow: Role[] }) {
  const { status, user } = useAuth()
  const { pathname, search } = useLocation()

  if (status === 'loading') return <FullPageLoader />
  if (!user) {
    return <Navigate replace to={`/login?redirectTo=${encodeURIComponent(pathname + search)}`} />
  }
  if (!hasAnyRole(user, allow)) {
    return <Navigate replace to={roleHomePath[primaryRole(user.roles)]} />
  }

  return <Outlet />
}
