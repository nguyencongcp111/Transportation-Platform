import { Text } from '@mantine/core'
import { Fragment, type ReactNode } from 'react'
import classes from './SeatDeckGrid.module.css'

/** Pixels between two seats. */
const GAP = { column: 8, row: 8 }

type Positioned = { deck: number; rowNo: number; colNo: number }

/**
 * Seat grid per deck (rowNo × colNo); a cell without a seat stays empty, which draws the aisle.
 * One deck stands in the middle; more decks share the width in equal parts, each in the middle of its own.
 * Each caller draws its own seat; the provider portal and the customer's booking page share this layout.
 */
export function SeatDeckGrid<T extends Positioned>({
  seats,
  seatWidth,
  gap = GAP,
  seatKey,
  renderSeat,
  showDeckTitle = true,
}: {
  seats: readonly T[]
  seatWidth: number
  gap?: { column: number; row: number }
  seatKey: (seat: T) => string
  renderSeat: (seat: T) => ReactNode
  /** Off when the page already names the deck, e.g. one tab per deck. */
  showDeckTitle?: boolean
}) {
  const decks = [...new Set(seats.map((s) => s.deck))].sort((a, b) => a - b)
  const widestDeck = Math.max(...seats.map((s) => s.colNo)) * (seatWidth + gap.column) - gap.column
  return (
    <div className={classes.decks}>
      {decks.map((deck) => {
        const onDeck = seats.filter((s) => s.deck === deck)
        const cols = Math.max(...onDeck.map((s) => s.colNo))
        const rows = Math.max(...onDeck.map((s) => s.rowNo))
        const at = (row: number, col: number) =>
          onDeck.find((s) => s.rowNo === row && s.colNo === col)
        return (
          <div key={deck} className={classes.deck} style={{ flexBasis: widestDeck }}>
            {showDeckTitle && (
              <Text size="sm" fw={600} ta="center" mb="xs">
                Tầng {deck}
              </Text>
            )}
            <div
              className={classes.seats}
              style={{
                rowGap: gap.row,
                columnGap: gap.column,
                gridTemplateColumns: `repeat(${cols}, ${seatWidth}px)`,
              }}
            >
              {Array.from({ length: rows * cols }, (_, i) => {
                const seat = at(Math.floor(i / cols) + 1, (i % cols) + 1)
                return seat ? (
                  <Fragment key={seatKey(seat)}>{renderSeat(seat)}</Fragment>
                ) : (
                  <span key={`empty-${i}`} />
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
