import { Button, Loader, Text, VisuallyHidden } from '@mantine/core'
import { IconChevronDown, IconChevronRight, IconUserCircle } from '@tabler/icons-react'
import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '@/shared/auth'
import defaultAvatar from '@/shared/assets/default-avatar.png'
import classes from './AccountMenu.module.css'

type AccountMenuProps = {
  /** `dark`: on the red header. `tab`: an item of the bottom navigation, so the popup opens upwards. */
  variant?: 'light' | 'dark' | 'tab'
  /** Phones show the icon without the text, for headers that have no room for it. */
  compactOnPhone?: boolean
  /** The account page is the current page. */
  active?: boolean
}

/** The "Tài khoản" button and its popup. The CSS runs the animation: panel first, then its content. */
export function AccountMenu({
  variant = 'light',
  compactOnPhone = false,
  active = false,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return
    setOpen(false)
    buttonRef.current?.focus()
  }

  function handleBlur(event: FocusEvent) {
    // Without a next target the window lost focus, or the click landed on something not focusable.
    if (event.relatedTarget && !rootRef.current?.contains(event.relatedTarget)) setOpen(false)
  }

  return (
    <div
      ref={rootRef}
      className={classes.root}
      data-variant={variant}
      data-compact={compactOnPhone || undefined}
      data-open={open || undefined}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    >
      <button
        ref={buttonRef}
        type="button"
        className={classes.button}
        aria-expanded={open}
        aria-controls={panelId}
        data-active={active || undefined}
        onClick={() => setOpen(!open)}
      >
        <IconUserCircle size={variant === 'tab' ? 22 : 20} stroke={1.6} aria-hidden />
        <span className={classes.label}>Tài khoản</span>
        {variant !== 'tab' && (
          <IconChevronDown className={classes.chevron} size={16} stroke={1.6} aria-hidden />
        )}
      </button>
      {/* Stays in the page while closed, so that closing can be animated. */}
      <div id={panelId} className={classes.panel} inert={!open} aria-hidden={!open}>
        <div className={classes.clip}>
          <div className={classes.content}>
            <AccountMenuContent onNavigate={() => setOpen(false)} />
          </div>
        </div>
      </div>
    </div>
  )
}

function AccountMenuContent({ onNavigate }: { onNavigate: () => void }) {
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
