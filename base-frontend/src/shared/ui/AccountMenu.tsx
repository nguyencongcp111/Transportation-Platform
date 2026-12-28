import { Button, Loader, Text, VisuallyHidden } from '@mantine/core'
import { IconChevronDown, IconChevronRight, IconUserCircle } from '@tabler/icons-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '@/shared/auth'
import defaultAvatar from '@/shared/assets/default-avatar.png'
import classes from './AccountMenu.module.css'
import { RollingPopup } from './rollingPopup/RollingPopup'

type AccountMenuProps = {
  /** `dark`: on the red header. `tab`: an item of the bottom navigation, so the popup opens upwards. */
  variant?: 'light' | 'dark' | 'tab'
  /** Phones show the icon without the text, for headers that have no room for it. */
  compactOnPhone?: boolean
  /** The account page is the current page. */
  active?: boolean
  /** Why to sign in, for a visitor who has not. */
  guestHint?: string
}

/** The "Tài khoản" button and its popup; RollingPopup runs the motion and the closing rules. */
export function AccountMenu({
  variant = 'light',
  compactOnPhone = false,
  active = false,
  guestHint,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false)

  return (
    <RollingPopup
      open={open}
      onOpenChange={setOpen}
      // On the bottom navigation there is only room above.
      side={variant === 'tab' ? 'above' : 'below'}
      align="end"
      className={classes.root}
      panelClassName={variant === 'tab' ? classes.tabPanel : undefined}
      data-variant={variant}
      data-compact={compactOnPhone || undefined}
      trigger={(props) => (
        <button
          {...props}
          type="button"
          className={classes.button}
          data-active={active || undefined}
        >
          <IconUserCircle size={variant === 'tab' ? 22 : 20} stroke={1.6} aria-hidden />
          <span className={classes.label}>Tài khoản</span>
          {variant !== 'tab' && (
            <IconChevronDown className={classes.chevron} size={16} stroke={1.6} aria-hidden />
          )}
        </button>
      )}
    >
      <AccountMenuContent guestHint={guestHint} onNavigate={() => setOpen(false)} />
    </RollingPopup>
  )
}

function AccountMenuContent({
  guestHint,
  onNavigate,
}: {
  guestHint?: string
  onNavigate: () => void
}) {
  const { status, user, logout } = useAuth()
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)

  async function handleSignOut() {
    setSigningOut(true)
    await logout()
    navigate('/login')
  }

  if (status === 'loading') return <Loader size="sm" mx="auto" my="xs" />

  if (!user) {
    return (
      <div className={classes.guest}>
        {guestHint && <Text fz={14}>{guestHint}</Text>}
        <Button component={Link} to="/login" fullWidth onClick={onNavigate}>
          Đăng nhập
        </Button>
        <Button component={Link} to="/register" variant="subtle" fullWidth onClick={onNavigate}>
          Đăng ký
        </Button>
      </div>
    )
  }

  return (
    <div className={classes.member}>
      <Link to="/account" className={classes.details} onClick={onNavigate}>
        <VisuallyHidden>Chi tiết tài khoản</VisuallyHidden>
        <img src={defaultAvatar} alt="" width={48} height={48} className={classes.avatar} />
        <span className={classes.identity}>
          <Text span fz={15} fw={600} truncate>
            {user.fullName}
          </Text>
          <Text span fz={13} c="dimmed" truncate>
            {user.email}
          </Text>
        </span>
        <IconChevronRight size={16} stroke={1.6} className={classes.detailsArrow} aria-hidden />
      </Link>
      <Button variant="light" fullWidth loading={signingOut} onClick={handleSignOut}>
        Đăng xuất
      </Button>
    </div>
  )
}
