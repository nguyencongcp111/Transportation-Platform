// Client-side guard: it only decides which UI to show. It is NOT security;
// the backend must always check permissions on every request.
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth, type Role } from '@/shared/auth'
import { ForbiddenPage } from './pages/ForbiddenPage'

export function RequireRole({ allow }: { allow: Role[] }) {
  const { user } = useAuth()
  const { pathname, search } = useLocation()

  if (!user) {
    return <Navigate replace to={`/login?redirectTo=${encodeURIComponent(pathname + search)}`} />
  }
  if (!allow.includes(user.role)) return <ForbiddenPage />

  return <Outlet />
}
