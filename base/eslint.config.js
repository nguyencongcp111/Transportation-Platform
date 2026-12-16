import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import { defineConfig, globalIgnores } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// Import boundaries: app → areas → shared. Areas never import each other.
const AREAS = ['customer', 'provider', 'driver', 'admin', 'support']

const noParentPath = {
  regex: '(^|/)\\.\\.(/|$)',
  message: 'Không dùng "..": dùng "./" hoặc alias "@/".',
}

// `no-restricted-imports` covers import, import type and export…from, but not
// dynamic import(), so the same patterns are applied to ImportExpression too.
// esquery regexes cannot contain "/", hence \x2F.
function boundaryRules(patterns) {
  const all = [noParentPath, ...patterns]
  return {
    'no-restricted-imports': [
      'error',
      { patterns: all.map(({ regex, message }) => ({ regex, message })) },
    ],
    'no-restricted-syntax': [
      'error',
      ...all.map(({ regex, message }) => ({
        selector: `ImportExpression[source.value=/${regex.replaceAll('/', '\\x2F')}/]`,
        message,
      })),
    ],
  }
}

export default defineConfig([
  globalIgnores(['dist', 'coverage']),
  {
    files: ['**/*.{ts,tsx}'],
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
    files: ['src/**/*.{ts,tsx}'],
    rules: boundaryRules([]),
  },
  ...AREAS.map((area) => ({
    files: [`src/areas/${area}/**/*.{ts,tsx}`],
    rules: boundaryRules([
      {
        regex: `^@/areas/(?!${area}(/|$))`,
        message: 'Area không được import area khác; chuyển phần dùng chung vào @/shared.',
      },
      {
        regex: '^@/app(/|$)',
        message: 'Area không được import @/app (hướng import: app → areas → shared).',
      },
    ]),
  })),
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: boundaryRules([
      {
        regex: '^@/(areas|app)(/|$)',
        message:
          '@/shared không được import @/app hoặc @/areas (hướng import: app → areas → shared).',
      },
    ]),
  },
  prettier,
])
