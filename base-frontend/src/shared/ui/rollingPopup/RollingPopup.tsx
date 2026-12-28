import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { chooseSide } from './chooseSide'
import classes from './RollingPopup.module.css'

export type RollingTriggerProps = {
  ref: Ref<HTMLButtonElement>
  'aria-expanded': boolean
  'aria-controls': string
  onClick: () => void
}

type RollingPopupProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger: (props: RollingTriggerProps) => ReactNode
  children: ReactNode
  /** `auto` measures on opening: below when the panel fits there, otherwise the roomier side. */
  side?: 'below' | 'above' | 'auto'
  /** Which edge of the trigger the panel lines up with. */
  align?: 'start' | 'end'
  className?: string
  panelClassName?: string
} & Omit<HTMLAttributes<HTMLDivElement>, 'children'>

/**
 * A button and the panel it opens, with the account popup's motion: the panel rolls out (220 ms), then its
 * content appears (160 ms); closing runs the other way. Closes on a second click, a click outside, Esc
 * (focus goes back to the button) or when focus leaves it. The panel stays in the page while closed, so
 * that closing can be animated.
 */
export function RollingPopup({
  open,
  onOpenChange,
  trigger,
  children,
  side = 'below',
  align = 'end',
  className,
  panelClassName,
  ...rest
}: RollingPopupProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const [measured, setMeasured] = useState<'above' | 'below'>('below')

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) onOpenChange(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open, onOpenChange])

  function toggle() {
    if (!open && side === 'auto' && rootRef.current && contentRef.current) {
      const rect = rootRef.current.getBoundingClientRect()
      setMeasured(
        chooseSide(
          { above: rect.top, below: window.innerHeight - rect.bottom },
          contentRef.current.offsetHeight,
        ),
      )
    }
    onOpenChange(!open)
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return
    onOpenChange(false)
    buttonRef.current?.focus()
  }

  function handleBlur(event: FocusEvent) {
    // Without a next target the window lost focus, or the click landed on something not focusable.
    if (event.relatedTarget && !rootRef.current?.contains(event.relatedTarget)) onOpenChange(false)
  }

  return (
    <div
      {...rest}
      ref={rootRef}
      className={[classes.root, className].filter(Boolean).join(' ')}
      data-open={open || undefined}
      data-side={side === 'auto' ? measured : side}
      data-align={align}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    >
      {trigger({
        ref: buttonRef,
        'aria-expanded': open,
        'aria-controls': panelId,
        onClick: toggle,
      })}
      <div
        id={panelId}
        className={[classes.panel, panelClassName].filter(Boolean).join(' ')}
        inert={!open}
        aria-hidden={!open}
      >
        <div className={classes.clip}>
          <div ref={contentRef} className={classes.content}>
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
