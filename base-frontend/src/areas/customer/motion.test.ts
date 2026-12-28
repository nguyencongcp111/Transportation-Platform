import { expect, it } from 'vitest'
import { sourceFiles } from '@/test/sourceFiles'

it('file CSS nào của khu khách hàng có transition hoặc animation thì có prefers-reduced-motion', () => {
  const missing = sourceFiles(['src/areas/customer'], /\.module\.css$/)
    .filter(({ text }) => /^\s*(transition|animation)[\w-]*:/m.test(text))
    .filter(({ text }) => !text.includes('@media (prefers-reduced-motion: reduce)'))
  expect(missing.map(({ path }) => path)).toEqual([])
})
