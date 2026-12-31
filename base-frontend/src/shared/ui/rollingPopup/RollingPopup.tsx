import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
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
  /** Which edge of the trigger the panel lines up with. `auto`: the left one, unless the panel would leave the window. */
  align?: 'start' | 'end' | 'auto'
  className?: string
  panelClassName?: string
} & Omit<HTMLAttributes<HTMLDivElement>, 'children'>

/** Room kept between a panel and the edge of the window. */
const EDGE_GAP = 8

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
  const panelRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const [measured, setMeasured] = useState<'above' | 'below'>('below')
  // `end` until the first opening: the hidden panel then cannot widen the page.
  const [measuredAlign, setMeasuredAlign] = useState<'start' | 'end'>('end')

  // On the document, not the root: focus may have left the popup (a control inside it turned disabled,
  // or the browser does not focus buttons on click) and Esc must still close it.
  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) onOpenChange(false)
    }
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return
      onOpenChange(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onOpenChange])

  // Closing makes the panel inert; focus inside it would drop to the page. Before the browser does that,
  // hand it back to the button.
  useLayoutEffect(() => {
    if (!open && panelRef.current?.contains(document.activeElement)) buttonRef.current?.focus()
  }, [open])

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
    if (!open && align === 'auto' && rootRef.current && panelRef.current) {
      const { left } = rootRef.current.getBoundingClientRect()
      const overflows = left + panelRef.current.offsetWidth > window.innerWidth - EDGE_GAP
      setMeasuredAlign(overflows ? 'end' : 'start')
    }
    onOpenChange(!open)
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
      data-align={align === 'auto' ? measuredAlign : align}
      onBlur={handleBlur}
    >
      {trigger({
        ref: buttonRef,
        'aria-expanded': open,
        'aria-controls': panelId,
        onClick: toggle,
      })}
      <div
        ref={panelRef}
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
