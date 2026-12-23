import { cleanSeatName, seatNameKey } from './seatNames'

// The draft behind the "Tự tạo sơ đồ" form. Pure functions; none changes its argument.

/** `name` is only set for a renamed seat; the others are numbered by position. */
export type GridSeat = { row: number; col: number; name?: string }

/** `count` is what the provider asked for and may exceed rows × cols; `seats` never does. */
export type GridDraft = { rows: number; cols: number; count: number; seats: GridSeat[] }

export const MAX_ROWS = 16
export const MAX_COLS = 6

type Cell = { row: number; col: number }

const byPosition = (a: Cell, b: Cell) => a.row - b.row || a.col - b.col
const isAt = (row: number, col: number) => (cell: Cell) => cell.row === row && cell.col === col
const autoCode = (index: number) => `A${String(index + 1).padStart(2, '0')}`

function emptyCells({ rows, cols, seats }: GridDraft): Cell[] {
  const taken = new Set(seats.map((s) => `${s.row}:${s.col}`))
  return Array.from({ length: rows * cols }, (_, i) => ({
    row: Math.floor(i / cols) + 1,
    col: (i % cols) + 1,
  })).filter((cell) => !taken.has(`${cell.row}:${cell.col}`))
}

const withSeats = (draft: GridDraft, seats: GridSeat[]): GridDraft => ({
  ...draft,
  seats: [...seats].sort(byPosition),
  count: seats.length,
})

export function newGrid(rows: number, cols: number): GridDraft {
  return resize({ rows, cols, count: 0, seats: [] }, { count: rows * cols })
}

/**
 * Drops seats from the end, or fills the first empty cells, until the grid holds `count` seats or is full.
 *
 * Changing only the rows or columns of a full grid keeps `count`, so losing a row is reported as too many seats.
 * Empty cells are there on purpose (an aisle), so a grid that has some only loses the seats of that row or column.
 */
export function resize(
  draft: GridDraft,
  patch: Partial<Pick<GridDraft, 'rows' | 'cols' | 'count'>>,
): GridDraft {
  const next = { ...draft, ...patch }
  const inside = draft.seats.filter((s) => s.row <= next.rows && s.col <= next.cols)
  const hadEmptyCells = draft.seats.length < draft.rows * draft.cols
  if (patch.count === undefined && hadEmptyCells) next.count = inside.length
  const kept = inside.slice(0, next.count)
  const added = emptyCells({ ...next, seats: kept }).slice(0, next.count - kept.length)
  return { ...next, seats: [...kept, ...added].sort(byPosition) }
}

export function addSeat(draft: GridDraft, row: number, col: number): GridDraft {
  return draft.seats.some(isAt(row, col)) ? draft : withSeats(draft, [...draft.seats, { row, col }])
}

export function removeSeat(draft: GridDraft, row: number, col: number): GridDraft {
  const at = isAt(row, col)
  return draft.seats.some(at)
    ? withSeats(
        draft,
        draft.seats.filter((s) => !at(s)),
      )
    : draft
}

const addFirst = (draft: GridDraft, inLine: (cell: Cell) => boolean) => {
  const cell = emptyCells(draft).find(inLine)
  return cell ? addSeat(draft, cell.row, cell.col) : draft
}
const removeLast = (draft: GridDraft, inLine: (cell: Cell) => boolean) => {
  const seat = draft.seats.findLast(inLine)
  return seat ? removeSeat(draft, seat.row, seat.col) : draft
}

export const addToRow = (draft: GridDraft, row: number) => addFirst(draft, (c) => c.row === row)
export const removeFromRow = (draft: GridDraft, row: number) =>
  removeLast(draft, (c) => c.row === row)
export const addToCol = (draft: GridDraft, col: number) => addFirst(draft, (c) => c.col === col)
export const removeFromCol = (draft: GridDraft, col: number) =>
  removeLast(draft, (c) => c.col === col)

/** Typing the number a seat already has puts it back to automatic numbering. */
export function renameSeat(draft: GridDraft, row: number, col: number, name: string): GridDraft {
  return {
    ...draft,
    seats: draft.seats.map((seat, i) => {
      if (!isAt(row, col)(seat)) return seat
      return seatNameKey(name) === seatNameKey(autoCode(i))
        ? { row, col }
        : { row, col, name: cleanSeatName(name) }
    }),
  }
}

/** Row by row, left to right; a renamed seat still uses up its number. */
export function seatCodes(draft: GridDraft): { row: number; col: number; seatCode: string }[] {
  return draft.seats.map(({ row, col, name }, i) => ({ row, col, seatCode: name ?? autoCode(i) }))
}

/** Why the draft cannot be saved, or null. */
export function gridProblem(draft: GridDraft): string | null {
  const max = draft.rows * draft.cols
  if (draft.count === 0) return 'Sơ đồ cần ít nhất 1 ghế.'
  if (draft.count > max)
    return `${draft.count} ghế vượt quá tối đa ${max} ghế (${draft.rows} hàng × ${draft.cols} cột). Giảm số ghế hoặc thêm hàng, cột.`
  const seen = new Set<string>()
  for (const { seatCode } of seatCodes(draft)) {
    const key = seatNameKey(seatCode)
    if (seen.has(key)) return `Có hai ghế cùng tên “${seatCode}”.`
    seen.add(key)
  }
  return null
}
