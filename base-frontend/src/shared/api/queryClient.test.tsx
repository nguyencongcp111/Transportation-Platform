import { useMutation, useQuery } from '@tanstack/react-query'
import { screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { ApiError } from './ApiError'
import { createQueryClient } from './queryClient'

type RetryFn = (failureCount: number, error: unknown) => boolean
const retry = () => createQueryClient().getDefaultOptions().queries!.retry as RetryFn

it('không retry lỗi 4xx', () => {
  expect(retry()(0, new ApiError({ status: 404, title: 'Not Found' }))).toBe(false)
})

it('retry lỗi 5xx và lỗi mạng tối đa 2 lần', () => {
  const error = new ApiError({ status: 503, title: 'Unavailable' })
  expect(retry()(0, error)).toBe(true)
  expect(retry()(1, error)).toBe(true)
  expect(retry()(2, error)).toBe(false)
  expect(retry()(0, new ApiError({ status: 0, title: 'Network' }))).toBe(true)
})

it('lỗi query hiện notification', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  function Probe() {
    useQuery({
      queryKey: ['probe'],
      queryFn: () =>
        Promise.reject(
          new ApiError({ status: 404, title: 'Not Found', detail: 'Không tìm thấy chuyến' }),
        ),
    })
    return null
  }
  renderWithProviders(<Probe />)
  expect(await screen.findByText('Không tìm thấy chuyến')).toBeInTheDocument()
  // chỉ một notification cho một lỗi (không báo trùng)
  expect(screen.getAllByText('Không tìm thấy chuyến')).toHaveLength(1)
})

it('lỗi mutation hiện notification đúng một lần', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  function Probe() {
    const m = useMutation({
      mutationFn: () => Promise.reject(new ApiError({ status: 403, title: 'Forbidden' })),
    })
    return <button onClick={() => m.mutate()}>Gửi</button>
  }
  const { user } = renderWithProviders(<Probe />)
  await user.click(screen.getByRole('button', { name: 'Gửi' }))
  expect(await screen.findByText('Bạn không có quyền thực hiện thao tác này.')).toBeInTheDocument()
  expect(screen.getAllByText('Bạn không có quyền thực hiện thao tác này.')).toHaveLength(1)
})

it('nhiều query cùng lỗi chỉ hiện một notification', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const fail = () => Promise.reject(new ApiError({ status: 404, title: 'Not Found' }))
  function Probe() {
    useQuery({ queryKey: ['a'], queryFn: fail })
    useQuery({ queryKey: ['b'], queryFn: fail })
    useQuery({ queryKey: ['c'], queryFn: fail })
    return null
  }
  renderWithProviders(<Probe />)
  expect(await screen.findByText('Not Found')).toBeInTheDocument()
  // give the other failures time to (not) add toasts
  await new Promise((r) => setTimeout(r, 50))
  expect(screen.getAllByText('Not Found')).toHaveLength(1)
})

it('query tự xử lý lỗi (meta.errorHandledByPage) không bật notification', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const { notifications } = await import('@mantine/notifications')
  const show = vi.spyOn(notifications, 'show')
  function Probe() {
    const q = useQuery({
      queryKey: ['handled'],
      queryFn: () => Promise.reject(new ApiError({ status: 404, title: 'Not Found' })),
      meta: { errorHandledByPage: true },
    })
    return <p>{q.isError ? 'trang tự xử lý' : '...'}</p>
  }
  renderWithProviders(<Probe />)
  expect(await screen.findByText('trang tự xử lý')).toBeInTheDocument()
  expect(show).not.toHaveBeenCalled()
})
