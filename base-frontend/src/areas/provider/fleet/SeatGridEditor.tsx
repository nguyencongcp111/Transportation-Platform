import {
  ActionIcon,
  Button,
  Group,
  NumberInput,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine/core'
import { IconMinus, IconPlus } from '@tabler/icons-react'
import { Fragment, useRef, useState, type ReactNode } from 'react'
import {
  addSeat,
  addToCol,
  addToRow,
  gridProblem,
  MAX_COLS,
  MAX_ROWS,
  removeFromCol,
  removeFromRow,
  removeSeat,
  renameSeat,
  resize,
  seatCodes,
  type GridDraft,
} from './seatGrid'
import { seatNameError } from './seatNames'
import classes from './SeatGridEditor.module.css'

type SeatGridEditorProps = {
  value: GridDraft
  onChange: (next: GridDraft) => void
  /** The fields above the size of the grid. */
  children?: ReactNode
}

/** Draws a one-deck seat layout: its size, which cells hold a seat, and what the seats are called. */
export function SeatGridEditor({ value, onChange, children }: SeatGridEditorProps) {
  const [picked, setPicked] = useState<{ row: number; col: number } | null>(null)
  const { rows, cols, count } = value
  const seats = seatCodes(value)
  const seatAt = (row: number, col: number) => seats.find((s) => s.row === row && s.col === col)
  const selected = picked && seatAt(picked.row, picked.col)
  const max = rows * cols

  return (
    <div className={classes.columns}>
      <Stack gap="sm">
        {children}
        <SimpleGrid cols={2} spacing="sm">
          <SizeInput
            label="Số hàng"
            unit="hàng"
            max={MAX_ROWS}
            field="rows"
            draft={value}
            onChange={onChange}
          />
          <SizeInput
            label="Số cột"
            unit="cột"
            max={MAX_COLS}
            field="cols"
            draft={value}
            onChange={onChange}
          />
        </SimpleGrid>
        <SizeInput
          label="Số ghế"
          field="count"
          draft={value}
          onChange={onChange}
          description={`Tối đa ${max} ghế (${rows} hàng × ${cols} cột).`}
          error={gridProblem(value)}
        />
        {selected && (
          <SelectedSeat
            key={`${selected.row}:${selected.col}:${selected.seatCode}`}
            code={selected.seatCode}
            otherCodes={seats.filter((s) => s !== selected).map((s) => s.seatCode)}
            onRename={(name) => onChange(renameSeat(value, selected.row, selected.col, name))}
            onRemove={() => {
              onChange(removeSeat(value, selected.row, selected.col))
              setPicked(null)
            }}
          />
        )}
      </Stack>
      <div className={classes.board}>
        <div
          className={classes.grid}
          style={{ gridTemplateColumns: `auto auto repeat(${cols}, minmax(66px, 1fr))` }}
        >
          <span />
          <span />
          {Array.from({ length: cols }, (_, i) => i + 1).map((col) => (
            <div key={col} className={classes.colHead}>
              <Text size="xs" c="dimmed">
                Cột {col}
              </Text>
              <Counter
                place={`cột ${col}`}
                count={seats.filter((s) => s.col === col).length}
                max={rows}
                onAdd={() => onChange(addToCol(value, col))}
                onRemove={() => onChange(removeFromCol(value, col))}
              />
            </div>
          ))}
          {Array.from({ length: rows }, (_, i) => i + 1).map((row) => (
            <Fragment key={row}>
              <Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
                Hàng {row}
              </Text>
              <Counter
                place={`hàng ${row}`}
                count={seats.filter((s) => s.row === row).length}
                max={cols}
                onAdd={() => onChange(addToRow(value, row))}
                onRemove={() => onChange(removeFromRow(value, row))}
              />
              {Array.from({ length: cols }, (_, i) => i + 1).map((col) => {
                const seat = seatAt(row, col)
                return seat ? (
                  <UnstyledButton
                    key={col}
                    className={classes.seat}
                    aria-label={`Ghế ${seat.seatCode}`}
                    aria-pressed={seat === selected}
                    onClick={() => setPicked(seat === selected ? null : { row, col })}
                  >
                    {seat.seatCode}
                  </UnstyledButton>
                ) : (
                  <UnstyledButton
                    key={col}
                    className={classes.empty}
                    aria-label={`Thêm ghế hàng ${row} cột ${col}`}
                    onClick={() => onChange(addSeat(value, row, col))}
                  >
                    <IconPlus size={12} aria-hidden />
                  </UnstyledButton>
                )
              })}
            </Fragment>
          ))}
        </div>
        <Text size="xs" c="dimmed" mt="xs">
          Bấm − / + để bớt, thêm ghế theo hàng hoặc cột. Bấm vào ghế để đổi tên.
        </Text>
        {count > max && (
          <Text size="xs" c="dimmed">
            Sơ đồ mới vẽ được {seats.length} ghế.
          </Text>
        )}
      </div>
    </div>
  )
}

type SizeInputProps = {
  label: string
  field: 'rows' | 'cols' | 'count'
  draft: GridDraft
  onChange: (next: GridDraft) => void
  /** With a unit and a maximum the input gets − and + buttons. */
  unit?: string
  max?: number
  description?: string
  error?: string | null
}

function SizeInput({
  label,
  field,
  draft,
  onChange,
  unit,
  max,
  description,
  error,
}: SizeInputProps) {
  // While someone types "29" the input passes through "" and "2". Every keystroke starts again from the grid as
  // it was on focus, so the passing values do not wipe out empty cells and seat names.
  const onFocus = useRef(draft)
  const [cleared, setCleared] = useState(false)
  const value = draft[field]
  const step = (delta: number) => onChange(resize(draft, { [field]: value + delta }))
  const stepper = (delta: 1 | -1, limit: boolean) => (
    <ActionIcon
      variant="subtle"
      aria-label={`${delta > 0 ? 'Thêm' : 'Bớt'} một ${unit}`}
      disabled={limit}
      onClick={() => step(delta)}
    >
      {delta > 0 ? <IconPlus size={15} /> : <IconMinus size={15} />}
    </ActionIcon>
  )

  return (
    <NumberInput
      label={label}
      value={cleared ? '' : value}
      min={unit ? 1 : 0}
      max={max}
      clampBehavior={max ? 'strict' : 'none'}
      allowDecimal={false}
      allowNegative={false}
      hideControls
      inputWrapperOrder={['label', 'input', 'description', 'error']}
      description={error ? undefined : description}
      error={error}
      leftSection={unit && stepper(-1, value <= 1)}
      rightSection={unit && stepper(1, value >= (max ?? Infinity))}
      styles={unit ? { input: { textAlign: 'center', fontWeight: 600 } } : undefined}
      onFocus={() => {
        onFocus.current = draft
      }}
      onBlur={() => setCleared(false)}
      onChange={(next) => {
        setCleared(next === '')
        if (typeof next === 'number' && next !== value)
          onChange(resize(onFocus.current, { [field]: next }))
      }}
    />
  )
}

function Counter({
  place,
  count,
  max,
  onAdd,
  onRemove,
}: {
  place: string
  count: number
  max: number
  onAdd: () => void
  onRemove: () => void
}) {
  return (
    <div className={classes.counter}>
      <ActionIcon
        size={20}
        variant="transparent"
        aria-label={`Bớt ghế ở ${place}`}
        disabled={count === 0}
        onClick={onRemove}
      >
        <IconMinus size={12} />
      </ActionIcon>
      {count}
      <ActionIcon
        size={20}
        variant="transparent"
        aria-label={`Thêm ghế ở ${place}`}
        disabled={count === max}
        onClick={onAdd}
      >
        <IconPlus size={12} />
      </ActionIcon>
    </div>
  )
}

function SelectedSeat({
  code,
  otherCodes,
  onRename,
  onRemove,
}: {
  code: string
  otherCodes: string[]
  onRename: (name: string) => void
  onRemove: () => void
}) {
  const [name, setName] = useState(code)
  const [error, setError] = useState<string | null>(null)

  function rename() {
    const problem = seatNameError(name, otherCodes)
    setError(problem)
    if (!problem) onRename(name)
  }

  return (
    <Stack gap="xs" className={classes.selected}>
      <Text size="13px" lh={1.4} fw={600}>
        Ghế đang chọn: {code}
      </Text>
      <TextInput
        label="Tên ghế"
        value={name}
        error={error}
        onChange={(e) => setName(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          // Not the whole form.
          e.preventDefault()
          rename()
        }}
      />
      <Group gap="xs">
        <Button size="xs" onClick={rename}>
          Đổi tên
        </Button>
        <Button size="xs" variant="default" onClick={onRemove}>
          Bỏ ghế này
        </Button>
      </Group>
    </Stack>
  )
}
