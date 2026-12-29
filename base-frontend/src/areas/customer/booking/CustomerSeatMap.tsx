import { FloatingIndicator, Tabs } from '@mantine/core'
import { IconArrowUp } from '@tabler/icons-react'
import { type ReactNode, useState } from 'react'
import { formatVnd } from '@/shared/lib/format'
import { usePhone } from '@/shared/lib/usePhone'
import { SeatDeckGrid } from '@/shared/ui'
import classes from './CustomerSeatMap.module.css'
import { SeatButton } from './SeatButton'
import { SeatLegend } from './SeatLegend'
import { seatSize } from './seatSize'
import type { TripSeatView } from './types'

type Props = {
  seats: TripSeatView[]
  selected: readonly string[]
  onToggle: (seat: TripSeatView) => void
  /** The trip no longer sells: every seat is shown but none can be picked. */
  disabled: boolean
  /** A hold is on its way to the server: the seats keep their look but do not react. */
  locked: boolean
  /** The free seats are out of reach until something else is done; they step back. */
  dimmed?: boolean
  /** Shown above the decks (one message at a time). */
  notice?: ReactNode
}

type Fare = { name: string; price: number }

function faresOf(seats: TripSeatView[]): Fare[] {
  const fares = new Map<string, Fare>()
  for (const { seatClassName: name, price } of seats) fares.set(`${name}|${price}`, { name, price })
  return [...fares.values()]
}

/**
 * The customer's seat map: one tab per deck. A deck with one fare names it on its tab; with several,
 * every seat carries its own price.
 */
export function CustomerSeatMap({
  seats,
  selected,
  onToggle,
  disabled,
  locked,
  dimmed,
  notice,
}: Props) {
  const phone = usePhone()
  const [tabList, setTabList] = useState<HTMLElement | null>(null)
  const [openedTab, setOpenedTab] = useState<HTMLElement | null>(null)
  const decks = [...new Set(seats.map((s) => s.deck))].sort((a, b) => a - b)
  const [opened, setOpened] = useState(decks[0])
  const picked = new Set(selected)
  // One size for the whole vehicle: seats do not change size between tabs.
  const size = seatSize(Math.max(...seats.map((s) => s.colNo)), phone)

  // A deck wider than the panel scrolls on its own (keyboard too), instead of pushing the page sideways.
  const grid = (onDeck: TripSeatView[]) => {
    const fares = faresOf(onDeck)
    return (
      <div className={classes.deck}>
        {fares.length > 1 && (
          <p className={classes.fares}>
            {fares.map(({ name, price }) => `${name} ${formatVnd(price)}`).join(' · ')}
          </p>
        )}
        <p className={classes.front}>
          <IconArrowUp size={16} stroke={1.6} aria-hidden /> Đầu xe
        </p>
        <div
          role="group"
          aria-label={`Sơ đồ ghế tầng ${onDeck[0]?.deck ?? 1}`}
          tabIndex={0}
          className={classes.scroll}
        >
          <SeatDeckGrid
            seats={onDeck}
            seatWidth={size.width}
            gap={{ column: size.column, row: size.row }}
            seatKey={(seat) => seat.tripSeatId}
            renderSeat={(seat) => (
              <SeatButton
                seat={seat}
                picked={picked.has(seat.tripSeatId)}
                closed={disabled}
                locked={locked}
                showPrice={fares.length > 1}
                width={size.width}
                onClick={() => onToggle(seat)}
              />
            )}
            showDeckTitle={false}
          />
        </div>
      </div>
    )
  }

  if (decks.length < 2) {
    const fares = faresOf(seats)
    return (
      <div className={classes.map} data-dimmed={dimmed || undefined}>
        {notice}
        {fares.length === 1 && (
          <p className={classes.onlyFare}>
            {fares[0].name} · {formatVnd(fares[0].price)}
          </p>
        )}
        <SeatLegend closed={disabled} />
        {grid(seats)}
      </div>
    )
  }

  return (
    <div className={classes.map} data-dimmed={dimmed || undefined}>
      {notice}
      <Tabs
        value={String(opened)}
        onChange={(deck) => setOpened(Number(deck))}
        classNames={{ list: classes.tabs, tab: classes.tab, tabLabel: classes.tabLabel }}
      >
        <Tabs.List ref={setTabList}>
          {decks.map((deck) => {
            const onDeck = seats.filter((s) => s.deck === deck)
            const count = onDeck.filter((s) => picked.has(s.tripSeatId)).length
            const fares = faresOf(onDeck)
            return (
              <Tabs.Tab
                key={deck}
                value={String(deck)}
                ref={deck === opened ? setOpenedTab : undefined}
              >
                <span>Tầng {deck}</span>{' '}
                {fares.length === 1 && (
                  <span className={classes.tabFare}>
                    {!phone && `${fares[0].name} · `}
                    {formatVnd(fares[0].price)}
                  </span>
                )}{' '}
                {count > 0 && <span className={classes.tabCount}>{count} ghế</span>}
              </Tabs.Tab>
            )
          })}
          <FloatingIndicator
            target={openedTab}
            parent={tabList}
            transitionDuration={200}
            className={classes.underline}
          />
        </Tabs.List>
        <SeatLegend closed={disabled} />
        {decks.map((deck) => (
          <Tabs.Panel key={deck} value={String(deck)}>
            {grid(seats.filter((s) => s.deck === deck))}
          </Tabs.Panel>
        ))}
      </Tabs>
    </div>
  )
}
