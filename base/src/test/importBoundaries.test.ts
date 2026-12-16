// @vitest-environment node
import { ESLint } from 'eslint'
import { beforeAll, describe, expect, it } from 'vitest'

const eslint = new ESLint()

async function ruleIds(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath })
  return result.messages.map((m) => m.ruleId)
}

describe('ranh giới import', () => {
  // The first lint loads the whole config (typescript-eslint etc.) and can take several seconds.
  beforeAll(async () => {
    await eslint.lintText('', { filePath: 'src/warmup.ts' })
  }, 30_000)

  it('area không import area khác', async () => {
    expect(
      await ruleIds("import '@/areas/customer/CustomerLayout'\n", 'src/areas/admin/x.ts'),
    ).toContain('no-restricted-imports')
  })

  it('area import chính nó và shared được', async () => {
    expect(
      await ruleIds(
        "import '@/areas/admin/AdminLayout'\nimport '@/shared/ui'\n",
        'src/areas/admin/x.ts',
      ),
    ).not.toContain('no-restricted-imports')
  })

  it('area không import app', async () => {
    expect(await ruleIds("import '@/app/routes'\n", 'src/areas/driver/x.ts')).toContain(
      'no-restricted-imports',
    )
  })

  it('shared không import app hoặc areas', async () => {
    expect(await ruleIds("import '@/app/routes'\n", 'src/shared/x.ts')).toContain(
      'no-restricted-imports',
    )
    expect(await ruleIds("import '@/areas/admin/AdminLayout'\n", 'src/shared/x.ts')).toContain(
      'no-restricted-imports',
    )
  })

  it('không dùng ../ trong src, kể cả sau alias', async () => {
    expect(await ruleIds("import '../shared/ui'\n", 'src/app/x.ts')).toContain(
      'no-restricted-imports',
    )
    expect(
      await ruleIds("import '@/areas/admin/../customer/x'\n", 'src/areas/admin/x.ts'),
    ).toContain('no-restricted-imports')
  })

  it('chặn import type và re-export vượt ranh giới', async () => {
    expect(
      await ruleIds("import type { X } from '@/areas/customer/x'\n", 'src/areas/admin/x.ts'),
    ).toContain('no-restricted-imports')
    expect(await ruleIds("export * from '@/areas/customer/x'\n", 'src/areas/admin/x.ts')).toContain(
      'no-restricted-imports',
    )
  })

  it('chặn import() động vượt ranh giới', async () => {
    expect(await ruleIds("void import('@/areas/customer/x')\n", 'src/areas/admin/x.ts')).toContain(
      'no-restricted-syntax',
    )
    expect(await ruleIds("void import('@/app/routes')\n", 'src/shared/x.ts')).toContain(
      'no-restricted-syntax',
    )
  })

  it('cho phép app import area, area import động trong chính nó', async () => {
    expect(
      await ruleIds("import '@/areas/customer/routes'\nimport '@/shared/ui'\n", 'src/app/x.ts'),
    ).toEqual([])
    expect(await ruleIds("void import('./AdminLayout')\n", 'src/areas/admin/x.ts')).toEqual([])
  })

  it.each([
    "import '@/./areas/customer/routes'\n",
    "import '@//areas/customer/routes'\n",
    "import '@/areas\\\\customer\\\\routes'\n",
    'void import(`@/areas/customer/routes`)\n',
    "const p = 'x'\nvoid import(p)\n",
    "type R = typeof import('@/areas/customer/routes')\n",
    "type A = typeof import('@/app/routes')\n",
    "void import.meta.glob('@/areas/customer/**')\n",
  ])('chặn cách lách từ area: %s', async (code) => {
    const ids = await ruleIds(code, 'src/areas/admin/x.ts')
    expect(
      ids.some((id) => id?.endsWith('no-restricted-imports') || id === 'no-restricted-syntax'),
    ).toBe(true)
  })

  it.each(["import '@/./app/routes'\n", "import '@/test/render'\n", "import '@/main'\n"])(
    'chặn cách lách từ shared: %s',
    async (code) => {
      const ids = await ruleIds(code, 'src/shared/x.ts')
      expect(
        ids.some((id) => id?.endsWith('no-restricted-imports') || id === 'no-restricted-syntax'),
      ).toBe(true)
    },
  )

  it('file test trong area/shared vẫn dùng được @/test', async () => {
    expect(await ruleIds("import '@/test/render'\n", 'src/shared/x.test.tsx')).toEqual([])
    expect(await ruleIds("import '@/test/render'\n", 'src/areas/admin/x.test.tsx')).toEqual([])
  })

  it('file test vẫn bị chặn import area khác', async () => {
    expect(await ruleIds("import '@/areas/customer/x'\n", 'src/areas/admin/x.test.tsx')).toContain(
      'no-restricted-imports',
    )
  })

  it('áp dụng cho cả .mts và .js', async () => {
    expect(await ruleIds("import '@/areas/customer/x'\n", 'src/areas/admin/x.mts')).toContain(
      'no-restricted-imports',
    )
    expect(await ruleIds("import '@/areas/customer/x'\n", 'src/areas/admin/x.js')).toContain(
      'no-restricted-imports',
    )
  })
})
