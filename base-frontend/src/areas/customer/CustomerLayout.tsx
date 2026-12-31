import { Group } from '@mantine/core'
import { IconHome, IconTicket } from '@tabler/icons-react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useMatch } from 'react-router'
import { useCustomerArea } from '@/shared/theme/useCustomerArea'
import { AccountMenu, AreaSwitcher } from '@/shared/ui'
import { MY_BOOKINGS } from './booking/bookingLinks'
import classes from './CustomerLayout.module.css'

const navItems = [
  { label: 'Trang chủ', to: '/', icon: IconHome },
  { ...MY_BOOKINGS, icon: IconTicket },
]

const GUEST_HINT = 'Đăng nhập để giữ ghế và xem vé của bạn.'

// Consumer experience: mobile-first, header + bottom nav on phones, no sidebar.
export function CustomerLayout() {
  useCustomerArea()
  const { pathname } = useLocation()
  const isSearch = useMatch('/search') !== null
  const isTrip = useMatch('/trips/:tripId/*') !== null
  const isBooking = useMatch('/bookings/:bookingId') !== null
  const isTicket = useMatch('/bookings/:bookingId/ticket') !== null
  const isStep = isTrip || isBooking
  // Results and the booking steps belong to the search that starts on the home page.
  const isActive = (to: string) =>
    pathname === to || (to === '/' && (isSearch || isStep)) || (to === MY_BOOKINGS.to && isTicket)

  return (
    <div
      className={classes.layout}
      data-layout="customer"
      // On phones these pages bring a header of their own, and picking seats needs the whole height.
      data-phone-header={isSearch || isStep || isTicket ? 'hidden' : undefined}
      data-phone-nav={isStep || isTicket ? 'hidden' : undefined}
    >
      <header className={classes.header}>
        <div className={classes.headerInner}>
          <Link to="/" className={classes.brand}>
            Transportation Platform
          </Link>
          <Group gap="lg" wrap="nowrap">
            <AreaSwitcher />
            <nav className={classes.desktopNav} aria-label="Điều hướng chính">
              {navItems.map(({ label, to }) => (
                <NavLink
                  key={to}
                  to={to}
                  end
                  className={classes.navItem}
                  data-active={isActive(to) || undefined}
                >
                  {label}
                </NavLink>
              ))}
              <AccountMenu active={pathname === '/account'} guestHint={GUEST_HINT} />
            </nav>
          </Group>
        </div>
      </header>

      <main className={classes.main} data-bleed={pathname === '/' || undefined}>
        <Outlet />
      </main>

      <nav className={classes.bottomNav} aria-label="Điều hướng dưới">
        {navItems.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end
            className={classes.bottomNavItem}
            data-active={isActive(to) || undefined}
          >
            <Icon size={22} stroke={1.6} aria-hidden />
            {label}
          </NavLink>
        ))}
        <AccountMenu variant="tab" active={pathname === '/account'} guestHint={GUEST_HINT} />
      </nav>
      {/* The page itself scrolls: a new page starts at the top, Back returns to where the customer was. */}
      <ScrollRestoration />
    </div>
  )
}
