import { screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { FormDialog } from './FormDialog'

function Page() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Thêm xe</button>
      {open && (
        <FormDialog title="Thêm xe" onClose={() => setOpen(false)}>
          <input aria-label="Biển số" />
        </FormDialog>
      )}
    </>
  )
}

const dialog = () => screen.queryByRole('dialog', { name: 'Thêm xe' })

async function openDialog() {
  const { user } = renderWithProviders(<Page />)
  await user.click(screen.getByRole('button', { name: 'Thêm xe' }))
  await user.type(screen.getByLabelText('Biển số'), '29F')
  return user
}

it('bấm ra ngoài không đóng, Esc và nút đóng thì đóng', async () => {
  const user = await openDialog()
  const overlay = document.querySelector('.mantine-Modal-inner')
  await user.click(overlay as Element)
  expect(dialog()).toBeInTheDocument()
  expect(screen.getByLabelText('Biển số')).toHaveValue('29F')
  await user.keyboard('{Escape}')
  expect(dialog()).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Thêm xe' }))
  await user.click(screen.getByRole('button', { name: 'Đóng' }))
  expect(dialog()).not.toBeInTheDocument()
})

it('đóng xong trả tiêu điểm về nút đã mở', async () => {
  const user = await openDialog()
  await user.keyboard('{Escape}')
  expect(screen.getByRole('button', { name: 'Thêm xe' })).toHaveFocus()
})
