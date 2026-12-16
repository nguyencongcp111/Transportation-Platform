import { expect, it, vi } from 'vitest'
import { createLogger } from './logger'

it('production không ghi debug/info nhưng vẫn ghi error', () => {
  const info = vi.spyOn(console, 'info').mockImplementation(() => {})
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const log = createLogger(true)
  log.info('a')
  log.error('b')
  expect(info).not.toHaveBeenCalled()
  expect(error).toHaveBeenCalledWith('b')
})

it('development ghi debug', () => {
  const debug = vi.spyOn(console, 'debug').mockImplementation(() => {})
  createLogger(false).debug('x', 1)
  expect(debug).toHaveBeenCalledWith('x', 1)
})
