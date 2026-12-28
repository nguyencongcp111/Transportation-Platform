import { screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { RollingPopup } from './RollingPopup'

function Harness({
  side,
  align,
  closeFromInside = false,
}: {
  side?: 'below' | 'above' | 'auto'
  align?: 'start' | 'end' | 'auto'
  closeFromInside?: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <RollingPopup
        open={open}
        onOpenChange={setOpen}
        side={side}
        align={align}
        trigger={(props) => (
          <button type="button" {...props}>
            Mở
          </button>
        )}
      >
        <button type="button" onClick={() => closeFromInside && setOpen(false)}>
          Bên trong
        </button>
      </RollingPopup>
      <button type="button">Ngoài</button>
    </>
  )
}

const trigger = () => screen.getByRole('button', { name: 'Mở' })
const root = () => trigger().parentElement!

afterEach(() => {
  vi.restoreAllMocks()
})

it('đóng thì nội dung ẩn với trình đọc màn hình', () => {
  renderWithProviders(<Harness />)
  expect(trigger()).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByRole('button', { name: 'Bên trong' })).not.toBeInTheDocument()
})

it('bấm nút thì mở, bấm lại thì đóng', async () => {
  const { user } = renderWithProviders(<Harness />)
  await user.click(trigger())
  expect(trigger()).toHaveAttribute('aria-expanded', 'true')
  expect(root()).toHaveAttribute('data-open')
  expect(screen.getByRole('button', { name: 'Bên trong' })).toBeInTheDocument()
  await user.click(trigger())
  expect(trigger()).toHaveAttribute('aria-expanded', 'false')
})

it('Esc đóng và trả focus về nút', async () => {
  const { user } = renderWithProviders(<Harness />)
  await user.click(trigger())
  await user.click(screen.getByRole('button', { name: 'Bên trong' }))
  await user.keyboard('{Escape}')
  expect(trigger()).toHaveAttribute('aria-expanded', 'false')
  expect(trigger()).toHaveFocus()
})

it('Esc vẫn đóng khi focus đã rời khỏi popup', async () => {
  const { user } = renderWithProviders(<Harness />)
  await user.click(trigger())
  ;(document.activeElement as HTMLElement).blur()
  await user.keyboard('{Escape}')
  expect(trigger()).toHaveAttribute('aria-expanded', 'false')
  expect(trigger()).toHaveFocus()
})

it('đóng khi focus đang ở trong popup thì focus về nút', async () => {
  const { user } = renderWithProviders(<Harness closeFromInside />)
  await user.click(trigger())
  await user.click(screen.getByRole('button', { name: 'Bên trong' }))
  expect(trigger()).toHaveAttribute('aria-expanded', 'false')
  expect(trigger()).toHaveFocus()
})

it('bấm ra ngoài thì đóng', async () => {
  const { user } = renderWithProviders(<Harness />)
  await user.click(trigger())
  await user.click(screen.getByRole('button', { name: 'Ngoài' }))
  expect(trigger()).toHaveAttribute('aria-expanded', 'false')
})

function placeTrigger(top: number, left = 0) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    top,
    bottom: top + 40,
    left,
    right: left + 300,
    width: 300,
    height: 40,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300)
}

it('side auto: sát đáy cửa sổ thì mở lên', async () => {
  placeTrigger(700)
  const { user } = renderWithProviders(<Harness side="auto" />)
  await user.click(trigger())
  expect(root()).toHaveAttribute('data-side', 'above')
})

it('side auto: còn chỗ bên dưới thì mở xuống', async () => {
  placeTrigger(100)
  const { user } = renderWithProviders(<Harness side="auto" />)
  await user.click(trigger())
  expect(root()).toHaveAttribute('data-side', 'below')
})

it('align auto: trước lần mở đầu, bảng ẩn không làm trang rộng thêm', () => {
  renderWithProviders(<Harness align="auto" />)
  // Hanging to the left of its button it can never add a sideways scroll.
  expect(root()).toHaveAttribute('data-align', 'end')
})

it.each([
  [100, 'start'],
  [900, 'end'],
])('align auto: nút cách mép trái %i thì canh theo %s', async (left, align) => {
  placeTrigger(100, left)
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(320)
  const { user } = renderWithProviders(<Harness align="auto" />)
  await user.click(trigger())
  expect(root()).toHaveAttribute('data-align', align)
})
