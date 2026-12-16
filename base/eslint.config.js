import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import { defineConfig, globalIgnores } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// ---------------------------------------------------------------------------
// Import boundaries: app → areas → shared. Areas never import each other.
// Guarded by src/test/importBoundaries.test.ts – add a case there for every change.
// ---------------------------------------------------------------------------
const AREAS = ['customer', 'provider', 'driver', 'admin', 'support']
const EXT = '{ts,tsx,mts,cts,js,jsx,mjs,cjs}'
const TEST_EXT = '{ts,tsx}'

const noParentPath = {
  regex: '(^|/)\\.\\.(/|$)',
  message: 'Không dùng "..": dùng "./" hoặc alias "@/".',
}
// Alternative spellings that resolve to the same file ("@/./x", "@//x", "@/x\\y")
// would slip past the boundary patterns, so they are rejected outright.
const nonCanonicalPath = {
  regex: '(^@/\\.|//|/\\./|\\\\)',
  message: 'Đường dẫn import không chuẩn: viết dạng "@/thu-muc/file" hoặc "./file".',
}
const noTestOrEntry = {
  regex: '^@/(test|main)(/|$)',
  message: 'Chỉ file *.test.* được import @/test; không import @/main.',
}

const esqueryRegex = (regex) => `/${regex.replaceAll('/', '\\x2F')}/i`

// `no-restricted-imports` covers import, import type and export…from. Dynamic
// import() and `typeof import()` types are AST nodes it does not see, so the same
// patterns are applied to them through `no-restricted-syntax`.
function boundaryRules(patterns, { forbidGlob = false } = {}) {
  const all = [noParentPath, nonCanonicalPath, ...patterns]
  return {
    'no-restricted-imports': [
      'error',
      { patterns: all.map(({ regex, message }) => ({ regex, message })) },
    ],
    'no-restricted-syntax': [
      'error',
      {
        selector: "ImportExpression:not([source.type='Literal'])",
        message: 'import() phải dùng chuỗi cố định để kiểm tra được ranh giới.',
      },
      ...all.flatMap(({ regex, message }) => [
        { selector: `ImportExpression[source.value=${esqueryRegex(regex)}]`, message },
        { selector: `TSImportType[source.value=${esqueryRegex(regex)}]`, message },
      ]),
      ...(forbidGlob
        ? [
            {
              selector: "MemberExpression[object.type='MetaProperty'][property.name=/^glob/]",
              message: 'Không dùng import.meta.glob trong areas/shared (vượt qua được ranh giới).',
            },
          ]
        : []),
    ],
  }
}

/** Boundary blocks for a folder: source files also may not import @/test or @/main. */
function boundaryBlocks(dir, patterns) {
  return [
    {
      files: [`${dir}/**/*.${EXT}`],
      ignores: [`${dir}/**/*.test.${TEST_EXT}`],
      rules: boundaryRules([...patterns, noTestOrEntry], { forbidGlob: true }),
    },
    {
      files: [`${dir}/**/*.test.${TEST_EXT}`],
      rules: boundaryRules(patterns, { forbidGlob: true }),
    },
  ]
}

const appImport = {
  regex: '^@/app(/|$)',
  message: 'Không được import @/app (hướng import: app → areas → shared).',
}

export default defineConfig([
  globalIgnores(['dist', 'coverage']),
  {
    files: ['**/*.{ts,tsx,mts,cts}', `src/**/*.${EXT}`],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
  },
  {
    files: [`src/**/*.${EXT}`],
    rules: boundaryRules([]),
  },
  ...AREAS.flatMap((area) =>
    boundaryBlocks(`src/areas/${area}`, [
      {
        regex: `^@/areas/(?!${area}(/|$))`,
        message: 'Area không được import area khác; chuyển phần dùng chung vào @/shared.',
      },
      appImport,
    ]),
  ),
  ...boundaryBlocks('src/shared', [
    {
      regex: '^@/areas(/|$)',
      message: '@/shared không được import @/areas (hướng import: app → areas → shared).',
    },
    appImport,
  ]),
  prettier,
])
