# Vite Frontend Foundation – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng Vite Base Project trong `base/`: React + TypeScript strict, Mantine, React Router v7 data mode, 5 khu vực có layout riêng; chạy được dev, lint, typecheck, test và build. Không có chức năng nghiệp vụ.

**Architecture:** Một ứng dụng SPA. `src/app` ráp providers, routes và guard; `src/areas/*` mỗi khu vực tự sở hữu layout, navigation và các trang placeholder, được lazy-load; `src/shared` chứa theme, component ghép, API client, auth giả lập, config và logger. Hướng import chỉ đi `app → areas → shared`, được ESLint ép buộc.

**Tech Stack:** Node 24, npm, Vite, React, TypeScript, React Router v7, Mantine (core, hooks, notifications), Tabler Icons, TanStack Query v5, ESLint 9 flat config, Prettier, Vitest, React Testing Library, jsdom.

**Spec:** `docs/superpowers/specs/2026-12-16-vite-base-project-design.md`

## Global Constraints

- Mã nguồn frontend nằm trong `C:\Projects\TransportationPlatform\base`; mọi lệnh `npm` chạy trong `base/`. Git repo nằm ở thư mục gốc `C:\Projects\TransportationPlatform`.
- Node `>=24 <25` (khớp `.nvmrc` = `24`), npm (không dùng pnpm/yarn).
- TypeScript `strict: true`.
- Runtime dependencies chỉ gồm: `react`, `react-dom`, `react-router`, `@mantine/core`, `@mantine/hooks`, `@mantine/notifications`, `@tabler/icons-react`, `@tanstack/react-query`.
- Dev dependencies: dependency của template Vite, `postcss`, `postcss-preset-mantine`, `postcss-simple-vars`, `prettier`, `eslint-config-prettier`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, cộng thêm `@types/node` (lý do ở Task 1). Không cài thêm gói nào khác.
- Một `MantineProvider` duy nhất. Không bọc lại component Mantine 1-1. Không Tailwind.
- Chỉ dùng import `./…` hoặc `@/…` trong `src`; không dùng `../`. Các area không import lẫn nhau; `shared` không import `app` hay `areas`.
- Toàn bộ chữ hiển thị là tiếng Việt.
- Lỗi API chỉ được chuẩn hóa ở một nơi là `apiFetch`. Notification và log cho lỗi API chỉ phát ra từ `QueryCache`/`MutationCache`; component không tự gọi `notifications.show` hay `logger.error` cho lỗi API (tránh báo trùng).
- Auth giả lập và `RequireRole` chỉ phục vụ phát triển và kiểm thử, không phải cơ chế bảo mật; backend luôn phải tự kiểm tra quyền.
- Ở production, `/api` phải được reverse proxy hoặc API Gateway định tuyến; Vite proxy chỉ chạy ở `npm run dev`.
- Biến môi trường phía client có tiền tố `VITE_` và không bao giờ chứa secret.
- Mỗi commit message kết thúc bằng dòng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Commit bằng đường dẫn cụ thể, không `git add -A`.
- Dùng phiên bản ổn định mới nhất do npm cài; nếu API của một thư viện khác với plan (do lên phiên bản), làm theo tài liệu chính thức của phiên bản đã cài và ghi chú lại.

## Review Focus

1. `VITE_API_BASE_URL` thiếu, rỗng hoặc có `/` ở cuối → báo lỗi rõ ràng khi khởi động / tự bỏ `/` cuối, không sinh URL `//`. *(Task 2)*
2. Backend tắt khiến gateway hoặc proxy trả HTML 502 thay vì JSON → vẫn ra `ApiError` có `status` và `title`, không văng lỗi `JSON.parse`. *(Task 5)*
3. Mất mạng (fetch reject) → `ApiError` `status: 0` với thông báo tiếng Việt; request bị hủy (`AbortError`) giữ nguyên để TanStack Query hủy đúng. *(Task 5)*
4. `sessionStorage` chứa dữ liệu đăng nhập giả bị hỏng hoặc có vai trò lạ → coi như chưa đăng nhập, không crash. *(Task 7)*
5. `/login?redirectTo=//evil.com` (hoặc URL tuyệt đối, `/\evil.com`) → bỏ qua, chuyển về trang chủ của vai trò. *(Task 8)*

---

## Tổng quan giai đoạn

| Giai đoạn | Task | Kết quả |
|---|---|---|
| **I. Nền dự án** | 1 – 3 | Git, scaffold Vite, Node 24, alias, Vitest, env, ESLint/Prettier và ranh giới import |
| **II. Nền dùng chung** | 4 – 7 | Mantine theme + providers + shared UI, API client + lỗi + logger, TanStack Query, auth giả lập |
| **III. Định tuyến & khu vực** | 8 – 10 | Router, guard, trang hệ thống, khu vực Customer; Provider/Admin/Supporter; Driver |
| **IV. Hoàn thiện** | 11 | README, script `verify`, kiểm tra thủ công, bản build tách chunk theo khu vực |

## Phụ thuộc giữa các task

```
1 ─► 2 ─► 3 ─► 4 ─► 5 ─► 6 ─► 7 ─► 8 ─► 9 ─► 10 ─► 11
```

| Task | Phụ thuộc trực tiếp | Lý do |
|---|---|---|
| 2 | 1 | Cần project Vite và alias |
| 3 | 2 | Test ranh giới import chạy bằng Vitest |
| 4 | 3 | File mới phải qua lint/format |
| 5 | 2 | Dùng `env`; (chạy sau 4 để giữ thứ tự tuyến tính) |
| 6 | 4, 5 | Cần `AppProviders` và `ApiError`, `logger` |
| 7 | 4 | `AuthProvider` được gắn vào `AppProviders` |
| 8 | 6, 7 | Router cần providers, auth và shared UI |
| 9, 10 | 8 | Thêm area vào `routes.tsx` |
| 11 | 1 – 10 | Kiểm chứng toàn bộ |

Tuần tự hoàn toàn: phù hợp Solo Developer; Task 9 và 10 có thể đổi chỗ cho nhau.

---

### Task 1: Git, scaffold Vite, Node 24 và alias `@/`

**Mục tiêu:** Có Git repo và project Vite React-TS sạch trong `base/`, ghim Node 24, alias `@/` hoạt động, build và lint chạy được.

**Files:**
- Create (gốc repo): `.gitignore`, `.gitattributes`
- Create (scaffold): `base/` theo template `react-ts`
- Create: `base/.nvmrc`, `base/.npmrc`, `base/src/app/App.tsx` (tạm thời, Task 8 sẽ xóa)
- Modify: `base/package.json`, `base/vite.config.ts`, `base/tsconfig.app.json`, `base/index.html`, `base/src/main.tsx`
- Delete: `base/src/App.tsx`, `base/src/App.css`, `base/src/index.css`, `base/src/assets/react.svg`, `base/public/vite.svg`

**Interfaces:**
- Produces: alias `@/*` → `base/src/*` (cả Vite và TypeScript); script `typecheck`.

- [ ] **Step 1: Khởi tạo Git ở thư mục gốc và commit tài liệu**

```powershell
cd C:\Projects\TransportationPlatform
git init -b main
```

`.gitignore` gốc: `node_modules/`, `dist/`, `coverage/`, `*.local`, `.DS_Store`, `Thumbs.db`, `~$*` (file khóa của Office).
`.gitattributes` gốc: `* text=auto eol=lf` và `*.xlsx binary` (tránh CRLF trên Windows làm `prettier --check` báo lỗi).

```powershell
git add -- .gitignore .gitattributes docs
git commit -m "chore: init repository with product docs and frontend design"
```

Expected: `git log --oneline` có 1 commit.

- [ ] **Step 2: Scaffold Vite vào `base/` (đang trống)**

```powershell
cd C:\Projects\TransportationPlatform
npm create vite@latest base -- --template react-ts
cd base
npm install
```

Nếu create-vite hỏi thêm (ví dụ dùng bundler thử nghiệm, hoặc "install and start now"), chọn **No**.

- [ ] **Step 3: Dọn boilerplate và tạo placeholder**

Xóa các file trong danh sách Delete; bỏ thẻ `<link rel="icon">` trong `index.html`. Sửa `index.html`: `<html lang="vi">`, `<title>Transportation Platform</title>`, viewport `width=device-width, initial-scale=1.0, viewport-fit=cover`.
`src/app/App.tsx` export `App()` trả về `<h1>Transportation Platform</h1>`. `src/main.tsx` render `<StrictMode><App /></StrictMode>` với `import { App } from '@/app/App'`.

- [ ] **Step 4: Ghim Node 24**

`base/.nvmrc`: `24`. `base/.npmrc`: `engine-strict=true`. `package.json`: `"engines": { "node": ">=24 <25" }` (đồng nhất với `.nvmrc`).

- [ ] **Step 5: Cấu hình alias `@/`**

Cài `npm i -D @types/node` (**lý do:** `vite.config.ts` cần `node:url` để tạo đường dẫn tuyệt đối cho alias; gói chỉ chứa type, không vào bundle).
`vite.config.ts`: `resolve.alias = { '@': fileURLToPath(new URL('./src', import.meta.url)) }`.
`tsconfig.app.json`: `"baseUrl": "."`, `"paths": { "@/*": ["src/*"] }`; giữ `"strict": true` của template.

- [ ] **Step 6: Thêm script `typecheck`**

`package.json` → `"typecheck": "tsc -b"` (giữ `dev`, `build`, `lint`, `preview` của template).

- [ ] **Step 7: Kiểm chứng**

Run: `npm run typecheck; npm run lint; npm run build`
Expected: cả 3 lệnh exit 0; `dist/index.html` tồn tại.
Run: `npm run dev` → mở `http://localhost:5173` thấy "Transportation Platform". Dừng server.

- [ ] **Step 8: Commit**

```powershell
cd C:\Projects\TransportationPlatform
git add -- base
git commit -m "chore(frontend): scaffold Vite React TS with Node 24 and @ alias"
```

(Kiểm tra `git status` để chắc `base/node_modules` và `base/dist` không bị add.)

---

### Task 2: Vitest và cấu hình môi trường

**Mục tiêu:** Chạy được test bằng Vitest + jsdom + jest-dom; đọc và kiểm tra biến môi trường khi khởi động; Vite dev proxy `/api`.

**Files:**
- Create: `base/src/test/setup.ts`, `base/src/shared/config/env.ts`, `base/src/shared/config/env.test.ts`
- Create: `base/.env`, `base/.env.development`, `base/.env.production`, `base/.env.example`
- Modify: `base/vite.config.ts`, `base/src/vite-env.d.ts`, `base/package.json`

**Interfaces:**
- Produces:
  - `type AppEnv = { apiBaseUrl: string }`
  - `readEnv(source: Record<string, string | boolean | undefined>): AppEnv`
  - `export const env: AppEnv = readEnv(import.meta.env)`
  - Scripts `test` (`vitest run`), `test:watch` (`vitest`)

**Quyết định về file env:** Vitest chạy ở mode `test` nên chỉ đọc `.env` và `.env.test`. Vì vậy giá trị mặc định chung đặt trong `.env` (được commit) thay vì chỉ trong `.env.development`:
- `.env`: `VITE_API_BASE_URL=/api`
- `.env.development`: `API_PROXY_TARGET=http://localhost:8080` (không có tiền tố `VITE_` nên không lộ ra trình duyệt; chỉ `vite.config.ts` đọc)
- `.env.production`: `VITE_API_BASE_URL=/api`, kèm chú thích: "Production: reverse proxy/API Gateway phải định tuyến /api tới backend; Vite proxy không tồn tại trong bản build"
- `.env.example`: liệt kê cả hai biến kèm chú thích; ghi rõ "không đặt secret vào biến VITE_"
- Ghi đè cá nhân dùng `.env.local` (đã bị `*.local` trong `.gitignore` bỏ qua)

- [ ] **Step 1: Cài Vitest**

`npm i -D vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event`

- [ ] **Step 2: Cấu hình test trong `vite.config.ts`**

Thêm `/// <reference types="vitest/config" />`; `test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'], restoreMocks: true }`. Dùng hàm `defineConfig(({ mode }) => …)` + `loadEnv(mode, process.cwd(), '')` để đặt `server.proxy['/api'] = { target: env.API_PROXY_TARGET ?? 'http://localhost:8080', changeOrigin: true }`.

`src/test/setup.ts`: `import '@testing-library/jest-dom/vitest'`; `afterEach(() => { cleanup(); sessionStorage.clear() })` (không bật `globals`, nên phải gọi `cleanup` thủ công).

- [ ] **Step 3: Viết test thất bại** — `src/shared/config/env.test.ts`

```ts
import { describe, expect, it } from 'vitest'
import { readEnv } from './env'

describe('readEnv', () => {
  it('đọc VITE_API_BASE_URL', () => {
    expect(readEnv({ VITE_API_BASE_URL: '/api' })).toEqual({ apiBaseUrl: '/api' })
  })

  it('bỏ dấu / ở cuối', () => {
    expect(readEnv({ VITE_API_BASE_URL: 'https://api.example.com/v1/' }).apiBaseUrl).toBe(
      'https://api.example.com/v1',
    )
  })

  it('báo lỗi khi thiếu hoặc rỗng', () => {
    expect(() => readEnv({})).toThrow(/VITE_API_BASE_URL/)
    expect(() => readEnv({ VITE_API_BASE_URL: '   ' })).toThrow(/VITE_API_BASE_URL/)
  })
})
```

- [ ] **Step 4: Chạy test để thấy fail**

Run: `npx vitest run src/shared/config/env.test.ts`
Expected: FAIL (không tìm thấy module `./env`).

- [ ] **Step 5: Implement `readEnv` và `env` trong `src/shared/config/env.ts`**

Trim giá trị; rỗng hoặc không phải string → `throw new Error('Thiếu biến môi trường VITE_API_BASE_URL (xem .env.example)')`; bỏ mọi `/` ở cuối. Khai báo `interface ImportMetaEnv { readonly VITE_API_BASE_URL: string }` trong `src/vite-env.d.ts`.

- [ ] **Step 6: Chạy test để thấy pass**

Run: `npm test`
Expected: 3 test PASS.

- [ ] **Step 7: Commit**

```powershell
cd C:\Projects\TransportationPlatform
git add -- base/package.json base/package-lock.json base/vite.config.ts base/src/vite-env.d.ts base/src/test base/src/shared/config base/.env base/.env.development base/.env.production base/.env.example
git commit -m "chore(frontend): add Vitest and validated environment config"
```

---

### Task 3: ESLint, Prettier và ranh giới import

**Mục tiêu:** Format thống nhất; ESLint chặn import vượt ranh giới; ranh giới này có test hồi quy.

**Files:**
- Create: `base/.prettierrc.json`, `base/.prettierignore`, `base/.editorconfig`, `base/src/test/importBoundaries.test.ts`
- Modify: `base/eslint.config.js`, `base/package.json`

**Interfaces:**
- Produces: scripts `format` (`prettier --write .`), `format:check` (`prettier --check .`); rule `no-restricted-imports` cho `src/**`.

**Quy tắc import (dùng `patterns[].regex` của `no-restricted-imports`):**

| Phạm vi file | Bị cấm |
|---|---|
| `src/**/*.{ts,tsx}` | đoạn `..` trong đường dẫn: `(^\|/)\.\.(/\|$)` (chỉ dùng `./` hoặc `@/`; chặn cả `@/areas/admin/../customer`) |
| `src/areas/<area>/**` | thêm `^@/areas/(?!<area>(/\|$))` và `^@/app(/\|$)` |
| `src/shared/**` | thêm `^@/(areas\|app)(/\|$)` |

Vì cấu hình rule ở block sau ghi đè toàn bộ block trước, mỗi block phải lặp lại pattern `..`.
`no-restricted-imports` kiểm tra `import`, `import type`, `export … from`, `export * from` nhưng **không** kiểm tra `import()` động. Vì vậy mỗi block thêm `no-restricted-syntax` với selector `ImportExpression` cùng các regex trên. Nếu selector regex của esquery không dùng được, thay cả hai rule bằng một rule cục bộ định nghĩa ngay trong `eslint.config.js` (plugin object, không thêm package) và ghi Ruling. Tạo các block area bằng `['customer','provider','driver','admin','support'].map(...)` trong `eslint.config.js`. Thông báo lỗi bằng tiếng Việt, ví dụ: "Area không được import area khác; chuyển phần dùng chung vào @/shared".

- [ ] **Step 1: Cài Prettier**

`npm i -D prettier eslint-config-prettier`

`.prettierrc.json`: `{ "semi": false, "singleQuote": true, "trailingComma": "all", "printWidth": 100 }` (khớp style template Vite).
`.prettierignore`: `dist`, `coverage`, `package-lock.json`.
`.editorconfig`: `root = true`; `[*]` `charset = utf-8`, `end_of_line = lf`, `indent_style = space`, `indent_size = 2`, `insert_final_newline = true`, `trim_trailing_whitespace = true`.
`eslint.config.js`: thêm `eslint-config-prettier` làm phần tử cuối; thêm `coverage` vào `globalIgnores`.

- [ ] **Step 2: Viết test thất bại** — `src/test/importBoundaries.test.ts`

```ts
// @vitest-environment node
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const eslint = new ESLint()

async function ruleIds(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath })
  return result.messages.map((m) => m.ruleId)
}

describe('ranh giới import', () => {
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
    expect(
      await ruleIds("void import('@/areas/customer/x')\n", 'src/areas/admin/x.ts'),
    ).toContain('no-restricted-syntax')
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
})
```

- [ ] **Step 3: Chạy test để thấy fail**

Run: `npx vitest run src/test/importBoundaries.test.ts`
Expected: FAIL ở các case có `toContain('no-restricted-imports')`.

- [ ] **Step 4: Thêm các block `no-restricted-imports` vào `eslint.config.js` theo bảng trên**

- [ ] **Step 5: Chạy test để thấy pass, rồi format toàn bộ**

Run: `npx vitest run src/test/importBoundaries.test.ts` → 9 PASS.
Run: `npm run format; npm run format:check; npm run lint` → exit 0.

- [ ] **Step 6: Commit**

```powershell
cd C:\Projects\TransportationPlatform
git add -- base
git commit -m "chore(frontend): add Prettier and enforce import boundaries"
```

---

### Task 4: Mantine theme, AppProviders và shared UI

**Mục tiêu:** Có một `MantineProvider` với theme dự án, Notifications, CSS của Mantine, PostCSS preset; 4 component ghép trong `shared/ui`; helper render cho test.

**Files:**
- Create: `base/postcss.config.cjs`, `base/src/shared/theme/theme.ts`, `base/src/app/AppProviders.tsx`, `base/src/app/AppProviders.test.tsx`
- Create: `base/src/shared/ui/PageHeader.tsx`, `EmptyState.tsx`, `ErrorFallback.tsx`, `FullPageLoader.tsx`, `index.ts`, `ui.test.tsx`
- Create: `base/src/test/render.tsx`
- Modify: `base/src/test/setup.ts`, `base/src/main.tsx`

**Interfaces:**
- Produces:
  - `theme: MantineThemeOverride` (từ `createTheme`)
  - `AppProviders({ children }: { children: ReactNode }): JSX.Element`: thứ tự `MantineProvider` → `Notifications` → children (Task 6 và Task 7 sẽ thêm provider)
  - `PageHeader({ title: string; description?: string; actions?: ReactNode })`: render `title` trong `Title order={1}`
  - `EmptyState({ title: string; description?: string; icon?: ReactNode; action?: ReactNode })`
  - `ErrorFallback({ title?: string; message: string; onRetry?: () => void })`: `title` mặc định `'Đã có lỗi xảy ra'`; nút `'Thử lại'` chỉ hiện khi có `onRetry`
  - `FullPageLoader({ label?: string })`: `Loader` canh giữa màn hình, `aria-label` mặc định `'Đang tải'`
  - `src/shared/ui/index.ts` re-export 4 component
  - `renderWithProviders(ui: ReactElement): RenderResult & { user: UserEvent }` trong `src/test/render.tsx`

- [ ] **Step 1: Cài Mantine**

```powershell
npm i @mantine/core @mantine/hooks @mantine/notifications @tabler/icons-react
npm i -D postcss postcss-preset-mantine postcss-simple-vars
```

`postcss.config.cjs`: plugin `postcss-preset-mantine` và `postcss-simple-vars` với các biến `mantine-breakpoint-xs` `36em`, `sm` `48em`, `md` `62em`, `lg` `75em`, `xl` `88em` (theo hướng dẫn cài đặt của Mantine).

- [ ] **Step 2: Bổ sung mock jsdom cho Mantine trong `src/test/setup.ts`**

`window.matchMedia` (trả về `{ matches: false, addEventListener, removeEventListener, … }`), `window.ResizeObserver` (class rỗng), `Element.prototype.scrollIntoView = () => {}`.

- [ ] **Step 3: Viết test thất bại** — `src/app/AppProviders.test.tsx` và `src/shared/ui/ui.test.tsx`

```tsx
// AppProviders.test.tsx
it('hiển thị notification', async () => {
  const { user } = renderWithProviders(
    <button onClick={() => notifications.show({ message: 'Xin chào' })}>Mở</button>,
  )
  await user.click(screen.getByRole('button', { name: 'Mở' }))
  expect(await screen.findByText('Xin chào')).toBeInTheDocument()
})
```

```tsx
// ui.test.tsx
it('PageHeader hiển thị tiêu đề cấp 1 và actions', () => {
  renderWithProviders(<PageHeader title="Tổng quan" actions={<button>Thêm</button>} />)
  expect(screen.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Thêm' })).toBeInTheDocument()
})
it('EmptyState hiển thị tiêu đề và mô tả', () => {
  renderWithProviders(<EmptyState title="Chưa có chuyến nào" description="Mô tả" />)
  expect(screen.getByText('Chưa có chuyến nào')).toBeInTheDocument()
  expect(screen.getByText('Mô tả')).toBeInTheDocument()
})
it('ErrorFallback có tiêu đề mặc định và gọi onRetry', async () => {
  const onRetry = vi.fn()
  const { user } = renderWithProviders(<ErrorFallback message="Lỗi mạng" onRetry={onRetry} />)
  expect(screen.getByText('Đã có lỗi xảy ra')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(onRetry).toHaveBeenCalledOnce()
})
it('ErrorFallback không có nút khi thiếu onRetry', () => {
  renderWithProviders(<ErrorFallback message="Lỗi" />)
  expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument()
})
it('FullPageLoader có nhãn truy cập', () => {
  renderWithProviders(<FullPageLoader />)
  expect(screen.getByLabelText('Đang tải')).toBeInTheDocument()
})
```

- [ ] **Step 4: Chạy test để thấy fail**

Run: `npm test` → FAIL (thiếu module).

- [ ] **Step 5: Implement theme, AppProviders, shared UI và `renderWithProviders`**

`theme.ts`: `createTheme({ primaryColor: 'blue', defaultRadius: 'md', fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif', headings: { fontFamily: <cùng giá trị> }, components: { Card: Card.extend({ defaultProps: { withBorder: true, padding: 'lg' } }), Modal: Modal.extend({ defaultProps: { centered: true } }) } })`. Font hệ thống hiển thị tốt tiếng Việt và không cần thêm gói nào.
`AppProviders`: `<MantineProvider theme={theme} defaultColorScheme="light">`, `<Notifications position="top-right" />`.
`main.tsx`: import `@mantine/core/styles.css` và `@mantine/notifications/styles.css` trước mọi import khác; bọc `<App />` bằng `<AppProviders>`.
`renderWithProviders`: `render(ui, { wrapper: AppProviders })` và trả thêm `user: userEvent.setup()`.

- [ ] **Step 6: Chạy test để thấy pass**

Run: `npm test` → toàn bộ PASS. Run: `npm run typecheck; npm run lint` → exit 0.

- [ ] **Step 7: Commit**

```powershell
cd C:\Projects\TransportationPlatform
git add -- base
git commit -m "feat(frontend): add Mantine theme, AppProviders and shared UI components"
```

---

### Task 5: Logger, ApiError và fetch wrapper

**Mục tiêu:** Mọi lời gọi API đi qua `apiFetch`, mọi lỗi được chuẩn hóa thành `ApiError` theo `ProblemDetail` của Spring.

**Files:**
- Create: `base/src/shared/lib/logger.ts`, `logger.test.ts`
- Create: `base/src/shared/api/ApiError.ts`, `ApiError.test.ts`, `client.ts`, `client.test.ts`

**Interfaces:**
- Consumes: `env.apiBaseUrl` (Task 2)
- Produces:
  - `type Logger = { debug, info, warn, error: (message: string, ...data: unknown[]) => void }`
  - `createLogger(isProduction: boolean): Logger`: khi `isProduction` thì `debug`/`info` không làm gì; `warn`/`error` luôn gọi `console.warn`/`console.error`
  - `export const logger = createLogger(import.meta.env.PROD)`
  - `type ApiErrorKind = 'network' | 'unauthorized' | 'forbidden' | 'validation' | 'server' | 'other'`
  - `class ApiError extends Error { name: 'ApiError'; status: number; title: string; detail?: string; type?: string; body?: unknown; get kind(): ApiErrorKind }` với constructor `new ApiError({ status, title, detail?, type?, body? })`; `message` = `detail ?? title`
  - `kind`: `0` → `network`; `401` → `unauthorized`; `403` → `forbidden`; `400`, `422` → `validation`; `>= 500` → `server`; còn lại → `other`
  - `getErrorMessage(error: unknown): string` theo `kind`:
    - `network` → `'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.'`
    - `unauthorized` → `'Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn.'`
    - `forbidden` → `'Bạn không có quyền thực hiện thao tác này.'`
    - `validation` → `detail ?? 'Dữ liệu gửi lên không hợp lệ.'`
    - `server` → `'Máy chủ đang gặp sự cố, vui lòng thử lại sau.'` (không hiện `detail` của backend)
    - `other` → `detail ?? title`
    - không phải `ApiError` → `'Đã có lỗi xảy ra, vui lòng thử lại.'` (không lộ message kỹ thuật)
  - `type ApiRequestOptions = Omit<RequestInit, 'body'> & { body?: unknown }`
  - `apiFetch<T>(path: string, options?: ApiRequestOptions): Promise<T>`: `path` bắt đầu bằng `/`
  - `setAccessTokenGetter(getter: () => string | null): void`: điểm gắn auth sau này; mặc định trả `null`

**Hành vi của `apiFetch`:** URL = `env.apiBaseUrl + path`; luôn có header `Accept: application/json`; nếu `body !== undefined` thì `JSON.stringify(body)` và đặt `Content-Type: application/json`; nếu getter trả token thì thêm `Authorization: Bearer <token>`. Response 204 hoặc body rỗng → `undefined`; `ok` → `response.json()`. Không `ok`: nếu `Content-Type` chứa `json` thì đọc `ProblemDetail` (`title`, `detail`, `type`, `status`), nếu không thì `title = response.statusText || 'Lỗi máy chủ'`, không parse JSON. `fetch` reject: `AbortError` được ném lại nguyên vẹn; lỗi khác → `ApiError({ status: 0, title: 'Không thể kết nối tới máy chủ' })`. `apiFetch` không log và không hiện notification (việc đó thuộc Task 6).

- [ ] **Step 1: Viết test thất bại**

```ts
// logger.test.ts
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
```

```ts
// ApiError.test.ts
const err = (status: number, detail?: string) => new ApiError({ status, title: 'T', detail })

it.each([
  [0, 'network'], [400, 'validation'], [401, 'unauthorized'], [403, 'forbidden'],
  [404, 'other'], [409, 'other'], [422, 'validation'], [500, 'server'], [503, 'server'],
] as const)('status %i → kind %s', (status, kind) => {
  expect(err(status).kind).toBe(kind)
})

it('getErrorMessage phân biệt 401, 403, validation, server', () => {
  expect(getErrorMessage(err(401, 'x'))).toBe('Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn.')
  expect(getErrorMessage(err(403, 'x'))).toBe('Bạn không có quyền thực hiện thao tác này.')
  expect(getErrorMessage(err(422, 'Số ghế phải lớn hơn 0'))).toBe('Số ghế phải lớn hơn 0')
  expect(getErrorMessage(err(400))).toBe('Dữ liệu gửi lên không hợp lệ.')
  expect(getErrorMessage(err(500, 'NullPointerException at ...'))).toBe('Máy chủ đang gặp sự cố, vui lòng thử lại sau.')
  expect(getErrorMessage(err(0))).toBe('Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.')
  expect(getErrorMessage(err(409, 'Ghế đã được giữ'))).toBe('Ghế đã được giữ')
  expect(getErrorMessage(new ApiError({ status: 404, title: 'Not Found' }))).toBe('Not Found')
  expect(getErrorMessage(new Error('stack trace nội bộ'))).toBe('Đã có lỗi xảy ra, vui lòng thử lại.')
})
```

```ts
// client.test.ts
const fetchMock = vi.fn()
beforeEach(() => vi.stubGlobal('fetch', fetchMock))
afterEach(() => {
  vi.unstubAllGlobals()
  setAccessTokenGetter(() => null)
})
const jsonResponse = (status: number, body: unknown, type = 'application/json') =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': type } })
const lastInit = () => fetchMock.mock.calls[0][1] as RequestInit
const lastHeaders = () => new Headers(lastInit().headers)

it('ghép baseURL và trả JSON', async () => {
  fetchMock.mockResolvedValue(jsonResponse(200, { id: 1 }))
  await expect(apiFetch('/trips/1')).resolves.toEqual({ id: 1 })
  expect(fetchMock.mock.calls[0][0]).toBe('/api/trips/1')
  expect(lastHeaders().get('Accept')).toBe('application/json')
})
it('gửi body dạng JSON', async () => {
  fetchMock.mockResolvedValue(jsonResponse(201, {}))
  await apiFetch('/bookings', { method: 'POST', body: { seat: 'A1' } })
  expect(lastInit().body).toBe('{"seat":"A1"}')
  expect(lastHeaders().get('Content-Type')).toBe('application/json')
})
it('204 trả undefined', async () => {
  fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
  await expect(apiFetch('/x', { method: 'DELETE' })).resolves.toBeUndefined()
})
it('ProblemDetail thành ApiError', async () => {
  fetchMock.mockResolvedValue(jsonResponse(409, { type: 'about:blank', title: 'Conflict', status: 409, detail: 'Ghế đã được giữ' }, 'application/problem+json'))
  await expect(apiFetch('/x')).rejects.toMatchObject({ name: 'ApiError', status: 409, title: 'Conflict', detail: 'Ghế đã được giữ' })
})
it('body lỗi là HTML vẫn ra ApiError', async () => {
  fetchMock.mockResolvedValue(new Response('<html>Bad Gateway</html>', { status: 502, statusText: 'Bad Gateway', headers: { 'Content-Type': 'text/html' } }))
  await expect(apiFetch('/x')).rejects.toMatchObject({ name: 'ApiError', status: 502, title: 'Bad Gateway' })
})
it('mất mạng thành ApiError status 0', async () => {
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
  await expect(apiFetch('/x')).rejects.toMatchObject({ name: 'ApiError', status: 0, title: 'Không thể kết nối tới máy chủ' })
})
it('AbortError giữ nguyên', async () => {
  fetchMock.mockRejectedValue(new DOMException('Aborted', 'AbortError'))
  await expect(apiFetch('/x')).rejects.toMatchObject({ name: 'AbortError' })
})
it('gắn Authorization khi có token', async () => {
  setAccessTokenGetter(() => 'abc')
  fetchMock.mockResolvedValue(jsonResponse(200, {}))
  await apiFetch('/me')
  expect(lastHeaders().get('Authorization')).toBe('Bearer abc')
})
```

- [ ] **Step 2: Chạy test để thấy fail**

Run: `npx vitest run src/shared/lib src/shared/api` → FAIL (thiếu module).

- [ ] **Step 3: Implement `logger.ts`, `ApiError.ts`, `client.ts` theo Interfaces và mô tả hành vi**

- [ ] **Step 4: Chạy test để thấy pass**

Run: `npm test` → toàn bộ PASS; `npm run typecheck; npm run lint` → exit 0.

- [ ] **Step 5: Commit**

```powershell
cd C:\Projects\TransportationPlatform
git add -- base/src/shared/lib base/src/shared/api
git commit -m "feat(frontend): add fetch API client, ApiError and logger"
```

---

### Task 6: TanStack Query

**Mục tiêu:** Có QueryClient dùng chung với chính sách retry hợp lý; lỗi query và mutation tự hiện notification.

**Files:**
- Create: `base/src/shared/api/queryClient.ts`, `queryClient.test.tsx`
- Modify: `base/src/app/AppProviders.tsx`

**Interfaces:**
- Consumes: `ApiError`, `getErrorMessage` (Task 5), `logger` (Task 5), `AppProviders` (Task 4)
- Produces: `createQueryClient(): QueryClient` với:
  - `queries.retry(failureCount, error)`: `false` nếu `error` là `ApiError` có `400 <= status < 500`; ngược lại `failureCount < 2`
  - `queries.staleTime: 30_000`
  - `QueryCache({ onError })`: `notifications.show({ color: 'red', title: 'Không tải được dữ liệu', message: getErrorMessage(error) })` và `logger.error`
  - `MutationCache({ onError })`: tương tự, `title: 'Thao tác thất bại'`
- `AppProviders` tạo client bằng `const [queryClient] = useState(createQueryClient)` (mỗi lần mount một client mới, nên test không dùng chung cache) và bọc `QueryClientProvider` bên trong `MantineProvider`.

- [ ] **Step 1: Cài** `npm i @tanstack/react-query`

- [ ] **Step 2: Viết test thất bại** — `queryClient.test.tsx`

```tsx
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
})
it('lỗi query hiện notification', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  function Probe() {
    useQuery({
      queryKey: ['probe'],
      queryFn: () => Promise.reject(new ApiError({ status: 404, title: 'Not Found', detail: 'Không tìm thấy chuyến' })),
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
```

- [ ] **Step 3: Chạy test để thấy fail** — `npx vitest run src/shared/api/queryClient.test.tsx` → FAIL.

- [ ] **Step 4: Implement `createQueryClient` và gắn vào `AppProviders`**

- [ ] **Step 5: Chạy test để thấy pass** — `npm test` → PASS; `npm run typecheck; npm run lint` → exit 0.

- [ ] **Step 6: Commit**

```powershell
cd C:\Projects\TransportationPlatform
git add -- base/package.json base/package-lock.json base/src/shared/api base/src/app/AppProviders.tsx
git commit -m "feat(frontend): configure TanStack Query with retry policy and error notifications"
```

---

### Task 7: Auth giả lập và vai trò

**Mục tiêu:** Chuyển được giữa 5 vai trò khi phát triển, giữ nguyên khi tải lại trang (trong phiên trình duyệt). Interface của context sẵn sàng để thay bằng auth thật.

**Files:**
- Create: `base/src/shared/auth/roles.ts`, `mockUser.ts`, `mockUser.test.ts`, `authContext.ts`, `AuthProvider.tsx`, `useAuth.ts`, `AuthProvider.test.tsx`, `index.ts`
- Modify: `base/src/app/AppProviders.tsx`

**Interfaces:**
- Produces:
  - `type Role = 'customer' | 'provider' | 'driver' | 'admin' | 'supporter'`
  - `ROLES: readonly Role[]` (theo thứ tự trên)
  - `roleLabel: Record<Role, string>` = `{ customer: 'Khách hàng', provider: 'Nhà cung cấp', driver: 'Tài xế', admin: 'Quản trị viên', supporter: 'Nhân viên hỗ trợ' }`
  - `roleHomePath: Record<Role, string>` = `{ customer: '/', provider: '/provider', driver: '/driver', admin: '/admin', supporter: '/support' }`
  - `type AuthUser = { id: string; displayName: string; role: Role }`
  - `MOCK_AUTH_STORAGE_KEY = 'tp.mockAuth'`
  - `createMockUser(role: Role): AuthUser` → `{ id: 'mock-<role>', displayName: '<roleLabel> (demo)', role }`
  - `readStoredUser(storage: Storage): AuthUser | null`: JSON hỏng, thiếu trường hoặc `role` không thuộc `ROLES` → `null`
  - `type AuthContextValue = { user: AuthUser | null; signInAs(role: Role): void; signOut(): void }`
  - `AuthProvider({ children })`: state khởi tạo từ `readStoredUser(sessionStorage)`; `signInAs` ghi vào `sessionStorage`; `signOut` xóa key
  - `useAuth(): AuthContextValue`: ném `Error('useAuth phải nằm trong AuthProvider')` nếu thiếu provider
  - `index.ts` re-export tất cả những thứ trên
- `AppProviders` bọc thêm `AuthProvider` (trong cùng, ngay bên ngoài children).
- Tách context, provider và hook thành 3 file để tuân thủ rule `react-refresh/only-export-components`.

- [ ] **Step 1: Viết test thất bại**

```ts
// mockUser.test.ts
it('đọc user hợp lệ', () => {
  sessionStorage.setItem(MOCK_AUTH_STORAGE_KEY, JSON.stringify(createMockUser('admin')))
  expect(readStoredUser(sessionStorage)).toEqual({ id: 'mock-admin', displayName: 'Quản trị viên (demo)', role: 'admin' })
})
it.each(['not-json', '{"id":"1","displayName":"x","role":"hacker"}', '{"role":"admin"}', 'null'])(
  'dữ liệu hỏng %s thành null',
  (raw) => {
    sessionStorage.setItem(MOCK_AUTH_STORAGE_KEY, raw)
    expect(readStoredUser(sessionStorage)).toBeNull()
  },
)
```

```tsx
// AuthProvider.test.tsx
it('đăng nhập, lưu phiên và đăng xuất', () => {
  const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })
  expect(result.current.user).toBeNull()
  act(() => result.current.signInAs('provider'))
  expect(result.current.user?.role).toBe('provider')
  expect(readStoredUser(sessionStorage)?.role).toBe('provider')
  act(() => result.current.signOut())
  expect(result.current.user).toBeNull()
  expect(sessionStorage.getItem(MOCK_AUTH_STORAGE_KEY)).toBeNull()
})
it('khôi phục user từ sessionStorage', () => {
  sessionStorage.setItem(MOCK_AUTH_STORAGE_KEY, JSON.stringify(createMockUser('driver')))
  const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })
  expect(result.current.user?.role).toBe('driver')
})
it('useAuth ngoài provider báo lỗi', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(() => renderHook(() => useAuth())).toThrow('useAuth phải nằm trong AuthProvider')
})
```

- [ ] **Step 2: Chạy test để thấy fail** — `npx vitest run src/shared/auth` → FAIL.
- [ ] **Step 3: Implement các file auth và gắn `AuthProvider` vào `AppProviders`**
- [ ] **Step 4: Chạy test để thấy pass** — `npm test` → PASS; `npm run typecheck; npm run lint` → exit 0.
- [ ] **Step 5: Commit**

```powershell
cd C:\Projects\TransportationPlatform
git add -- base/src/shared/auth base/src/app/AppProviders.tsx
git commit -m "feat(frontend): add mock auth with role switching"
```

---

### Task 8: Router, guard, trang hệ thống và khu vực Customer

**Mục tiêu:** React Router v7 data mode chạy với lazy route; có `RequireRole`, trang Login giả lập, 404, 403, trang lỗi; khu vực Customer có layout mobile-first (dùng CSS Module) và 2 trang placeholder.

**Files:**
- Create: `base/src/app/routes.tsx`, `router.ts`, `routes.test.tsx`, `RequireRole.tsx`, `RequireRole.test.tsx`, `safeRedirect.ts`, `safeRedirect.test.ts`
- Create: `base/src/app/pages/LoginPage.tsx`, `NotFoundPage.tsx`, `ForbiddenPage.tsx`, `RouteErrorPage.tsx`, `RouteErrorPage.test.tsx`
- Create: `base/src/areas/customer/routes.tsx`, `CustomerLayout.tsx`, `CustomerLayout.module.css`, `pages/CustomerHomePage.tsx`, `pages/CustomerAccountPage.tsx`
- Modify: `base/src/main.tsx`, `base/src/test/render.tsx`
- Delete: `base/src/app/App.tsx`

**Interfaces:**
- Consumes: `AppProviders` (4, 6, 7), `useAuth`, `roleHomePath`, `roleLabel`, `ROLES`, `createMockUser`, `MOCK_AUTH_STORAGE_KEY` (7), `PageHeader`, `ErrorFallback`, `FullPageLoader`, `EmptyState` (4), `logger` (5)
- Produces:
  - `safeRedirect(target: string | null, fallback: string): string`: chỉ chấp nhận chuỗi bắt đầu bằng đúng một `/` và không theo sau bởi `/` hoặc `\`
  - `RequireRole({ allow }: { allow: Role[] })`: chưa đăng nhập → `<Navigate replace to={'/login?redirectTo=' + encodeURIComponent(pathname + search)} />`; sai vai trò → `<ForbiddenPage />`; đúng vai trò → `<Outlet />`. Comment đầu file ghi rõ: guard phía client chỉ điều hướng giao diện, không phải bảo mật; backend luôn phải kiểm tra quyền
  - `routes: RouteObject[]` (trong `app/routes.tsx`); `router = createBrowserRouter(routes)` (trong `app/router.ts`)
  - Mỗi area export **một route object không có path** dạng `export const customerRoutes: RouteObject`, gồm route layout lazy và các route trang con lazy:
    `{ lazy: async () => ({ Component: (await import('./CustomerLayout')).CustomerLayout }), children: [{ index: true, lazy: … CustomerHomePage }, { path: 'account', lazy: … CustomerAccountPage }] }`
  - `renderRoute(path: string, options?: { signedInAs?: Role }): RenderResult & { user: UserEvent }` trong `src/test/render.tsx`: ghi `createMockUser(role)` vào `sessionStorage` (nếu có), rồi render `<AppProviders><RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} /></AppProviders>`

**Cây route của Task 8** (Task 9 và 10 sẽ thêm area):
```
{ path: '/', errorElement: <RouteErrorPage/>, HydrateFallback: FullPageLoader, children: [
    { path: 'login', element: <LoginPage/> },
    { errorElement: <RouteErrorPage/>, children: [customerRoutes] },
    { path: '*', element: <NotFoundPage/> },
]}
```

**Copy cố định:** 404 có tiêu đề `'Không tìm thấy trang'` và link `'Về trang chủ'`. 403 có tiêu đề `'Không có quyền truy cập'`. Login có tiêu đề `'Đăng nhập (giả lập)'`, một `Alert` màu vàng với nội dung `'Chỉ dùng cho phát triển và kiểm thử. Đây không phải cơ chế bảo mật.'`, và mỗi vai trò một nút, tên nút là `roleLabel[role]`. Sau khi bấm: `signInAs(role)` rồi `navigate(safeRedirect(redirectTo, roleHomePath[role]), { replace: true })`. RouteErrorPage: lỗi 404 của router → nội dung 404; lỗi khác → `ErrorFallback` với message `'Trang gặp sự cố ngoài ý muốn.'`, `onRetry = () => window.location.reload()` và `logger.error`. Trang chủ Customer: `PageHeader title="Trang chủ"`. Trang Tài khoản: `PageHeader title="Tài khoản"`; nếu đã đăng nhập thì hiện `user.displayName` và nút `'Đăng xuất'`, nếu chưa thì link `'Đăng nhập'`.

**CustomerLayout:** `AppShell` có `header` (tên "Transportation Platform", liên kết Đăng nhập/Tài khoản từ `sm` trở lên) và `footer` chỉ hiện dưới `sm` (`hiddenFrom="sm"`), chứa bottom nav 2 mục `Trang chủ` (`/`) và `Tài khoản` (`/account`), icon Tabler. Style bottom nav nằm trong `CustomerLayout.module.css`, dùng biến `var(--mantine-color-*)`, `padding-bottom: env(safe-area-inset-bottom)` và `@media (min-width: $mantine-breakpoint-sm)`. Nội dung chính giới hạn `Container size="md"`.

- [ ] **Step 1: Viết test thất bại**

```ts
// safeRedirect.test.ts
it.each([
  ['/account', '/account'],
  ['/provider?tab=1', '/provider?tab=1'],
  ['//evil.com', '/'],
  ['/\\evil.com', '/'],
  ['https://evil.com', '/'],
  ['account', '/'],
  [null, '/'],
])('safeRedirect(%s) → %s', (input, expected) => {
  expect(safeRedirect(input, '/')).toBe(expected)
})
```

```tsx
// RequireRole.test.tsx — router riêng để kiểm thử guard độc lập
function LoginProbe() {
  const { search } = useLocation()
  return <p>login{search}</p>
}
const testRoutes: RouteObject[] = [
  { path: '/login', element: <LoginProbe /> },
  { path: '/secret', element: <RequireRole allow={['admin']} />, children: [{ index: true, element: <p>Bí mật</p> }] },
]
function renderGuard(signedInAs?: Role) {
  if (signedInAs) sessionStorage.setItem(MOCK_AUTH_STORAGE_KEY, JSON.stringify(createMockUser(signedInAs)))
  return renderWithProviders(<RouterProvider router={createMemoryRouter(testRoutes, { initialEntries: ['/secret'] })} />)
}
it('chưa đăng nhập → về login kèm redirectTo', async () => {
  renderGuard()
  expect(await screen.findByText('login?redirectTo=%2Fsecret')).toBeInTheDocument()
})
it('sai vai trò → 403', async () => {
  renderGuard('customer')
  expect(await screen.findByText('Không có quyền truy cập')).toBeInTheDocument()
})
it('đúng vai trò → nội dung', async () => {
  renderGuard('admin')
  expect(await screen.findByText('Bí mật')).toBeInTheDocument()
})
```

```tsx
// RouteErrorPage.test.tsx
it('hiển thị fallback khi route ném lỗi', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  function Boom(): never { throw new Error('boom') }
  const router = createMemoryRouter([{ path: '/', Component: Boom, errorElement: <RouteErrorPage /> }])
  renderWithProviders(<RouterProvider router={router} />)
  expect(await screen.findByText('Đã có lỗi xảy ra')).toBeInTheDocument()
  expect(screen.getByText('Trang gặp sự cố ngoài ý muốn.')).toBeInTheDocument()
  expect(screen.queryByText('boom')).not.toBeInTheDocument()
})
```

```tsx
// routes.test.tsx
it('trang chủ Customer công khai', async () => {
  renderRoute('/')
  expect(await screen.findByRole('heading', { name: 'Trang chủ' })).toBeInTheDocument()
})
it('route lạ → 404', async () => {
  renderRoute('/khong-ton-tai')
  expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument()
})
it('login có nút cho cả 5 vai trò và cảnh báo giả lập', async () => {
  renderRoute('/login')
  expect(await screen.findByText('Chỉ dùng cho phát triển và kiểm thử. Đây không phải cơ chế bảo mật.')).toBeInTheDocument()
  for (const role of ROLES) {
    expect(await screen.findByRole('button', { name: roleLabel[role] })).toBeInTheDocument()
  }
})
it('đăng nhập rồi quay về redirectTo', async () => {
  const { user } = renderRoute('/login?redirectTo=%2Faccount')
  await user.click(await screen.findByRole('button', { name: 'Khách hàng' }))
  expect(await screen.findByRole('heading', { name: 'Tài khoản' })).toBeInTheDocument()
  expect(screen.getByText('Khách hàng (demo)')).toBeInTheDocument()
})
it('redirectTo ra ngoài bị bỏ qua', async () => {
  const { user } = renderRoute('/login?redirectTo=%2F%2Fevil.com')
  await user.click(await screen.findByRole('button', { name: 'Khách hàng' }))
  expect(await screen.findByRole('heading', { name: 'Trang chủ' })).toBeInTheDocument()
})
```

- [ ] **Step 2: Chạy test để thấy fail** — `npx vitest run src/app` → FAIL.

- [ ] **Step 3: Cài router** — `npm i react-router`

- [ ] **Step 4: Implement theo Interfaces và copy cố định**

`main.tsx`: `<StrictMode><AppProviders><RouterProvider router={router} /></AppProviders></StrictMode>`; xóa `src/app/App.tsx`.

- [ ] **Step 5: Chạy test để thấy pass** — `npm test` → PASS; `npm run typecheck; npm run lint` → exit 0.

- [ ] **Step 6: Kiểm tra thủ công** — `npm run dev`: `/` hiển thị Trang chủ; DevTools chế độ iPhone 12/13 (390×844) thấy bottom nav; màn rộng thì bottom nav ẩn; `/login` → chọn Khách hàng → `/account`.

- [ ] **Step 7: Commit**

```powershell
cd C:\Projects\TransportationPlatform
git add -- base
git commit -m "feat(frontend): add data router, role guard, system pages and customer area"
```

---

### Task 9: Khu vực Provider, Admin, Supporter (dashboard)

**Mục tiêu:** Ba khu vực dashboard, mỗi khu vực tự có layout `AppShell` (sidebar + header) và trang Tổng quan placeholder, được bảo vệ theo vai trò.

**Files:**
- Create cho mỗi `<area>` ∈ {`provider`, `admin`, `support`}: `base/src/areas/<area>/routes.tsx`, `<Area>Layout.tsx`, `pages/<Area>DashboardPage.tsx` (tên layout: `ProviderLayout`, `AdminLayout`, `SupportLayout`)
- Modify: `base/src/app/routes.tsx`, `base/src/app/routes.test.tsx`

**Interfaces:**
- Consumes: `useAuth`, `roleLabel` (7), `PageHeader` (4), mẫu route object không path (8)
- Produces: `providerRoutes`, `adminRoutes`, `supportRoutes: RouteObject` (không path, layout và trang đều lazy)
- `app/routes.tsx` thêm, trước route `*`:
  `{ path: 'provider', element: <RequireRole allow={['provider']} />, errorElement: <RouteErrorPage />, children: [providerRoutes] }`, tương tự `admin` → `['admin']`, `support` → `['supporter']`.

**Mỗi layout:** `AppShell` với `header={{ height: 56 }}`, `navbar={{ width: 260, breakpoint: 'sm', collapsed: { mobile: !opened } }}` (`useDisclosure` cho nút Burger `hiddenFrom="sm"`). Header hiện tiêu đề khu vực = `roleLabel[<role>]`, `user.displayName` và nút `'Đăng xuất'` (`signOut()` rồi `navigate('/login')`). Navbar là mảng `navItems` khai báo trong chính file layout, hiện có 1 mục `{ label: 'Tổng quan', to: '/<area>', icon: IconLayoutDashboard }`, render bằng `NavLink` của Mantine với `component={Link}` và `active` theo `useLocation`. Trang dashboard: `PageHeader title="Tổng quan"` cùng một `EmptyState` nói rằng nội dung sẽ có ở các sprint sau. **Ba layout cố ý viết riêng, không tạo shell dùng chung** (theo spec 5.1).

- [ ] **Step 1: Viết test thất bại** — thêm vào `routes.test.tsx`

```tsx
it.each([
  ['/provider', 'provider', 'Nhà cung cấp'],
  ['/admin', 'admin', 'Quản trị viên'],
  ['/support', 'supporter', 'Nhân viên hỗ trợ'],
] as const)('%s hiển thị dashboard cho vai trò %s', async (path, role, title) => {
  renderRoute(path, { signedInAs: role })
  expect(await screen.findByRole('heading', { name: 'Tổng quan' })).toBeInTheDocument()
  expect(screen.getByText(title)).toBeInTheDocument()
})
it('dashboard chưa đăng nhập → login', async () => {
  renderRoute('/admin')
  expect(await screen.findByText('Đăng nhập (giả lập)')).toBeInTheDocument()
})
it('dashboard sai vai trò → 403', async () => {
  renderRoute('/admin', { signedInAs: 'provider' })
  expect(await screen.findByText('Không có quyền truy cập')).toBeInTheDocument()
})
it('đăng xuất về login', async () => {
  const { user } = renderRoute('/provider', { signedInAs: 'provider' })
  await user.click(await screen.findByRole('button', { name: 'Đăng xuất' }))
  expect(await screen.findByText('Đăng nhập (giả lập)')).toBeInTheDocument()
})
```

`getByText` khớp toàn bộ chuỗi nên không trùng với tên hiển thị `'… (demo)'`. Nếu layout hiện tiêu đề ở nhiều chỗ, giới hạn phạm vi bằng `within(screen.getByRole('banner'))`.

- [ ] **Step 2: Chạy test để thấy fail** — `npx vitest run src/app/routes.test.tsx` → FAIL ở các case mới.
- [ ] **Step 3: Implement 3 area và đăng ký route**
- [ ] **Step 4: Chạy test để thấy pass** — `npm test` → PASS; `npm run typecheck; npm run lint` → exit 0.
- [ ] **Step 5: Kiểm tra thủ công** — đăng nhập lần lượt 3 vai trò: sidebar hiện trên desktop; trên mobile, sidebar ẩn và mở bằng Burger.
- [ ] **Step 6: Commit**

```powershell
cd C:\Projects\TransportationPlatform
git add -- base/src/areas/provider base/src/areas/admin base/src/areas/support base/src/app/routes.tsx base/src/app/routes.test.tsx
git commit -m "feat(frontend): add provider, admin and supporter dashboard areas"
```

---

### Task 10: Khu vực Driver (mobile-first)

**Mục tiêu:** Layout toàn màn hình cho điện thoại, không sidebar, có thanh thao tác ở đáy tôn trọng safe-area của iPhone.

**Files:**
- Create: `base/src/areas/driver/routes.tsx`, `DriverLayout.tsx`, `DriverLayout.module.css`, `pages/DriverHomePage.tsx`
- Modify: `base/src/app/routes.tsx`, `base/src/app/routes.test.tsx`

**Interfaces:**
- Consumes: như Task 9, thêm `EmptyState` (4)
- Produces: `driverRoutes: RouteObject`; `app/routes.tsx` thêm `{ path: 'driver', element: <RequireRole allow={['driver']} />, errorElement: <RouteErrorPage />, children: [driverRoutes] }`.

**DriverLayout:** khung cột `min-height: 100dvh`: thanh trên (tiêu đề `'Tài xế'`, `displayName`, nút `'Đăng xuất'`), vùng `main` co giãn chứa `<Outlet />`, và vùng `footer` cố định ở đáy với `padding-bottom: calc(var(--mantine-spacing-md) + env(safe-area-inset-bottom))`, chứa placeholder cho nút thao tác chính (`Button fullWidth size="xl" disabled` với nhãn `'Sẵn sàng nhận chuyến (sắp có)'`). Chưa có logic sẵn sàng. Style nằm trong `DriverLayout.module.css`. Trang chủ Driver: `EmptyState title="Chưa có chuyến nào"`.

- [ ] **Step 1: Viết test thất bại** — thêm vào `routes.test.tsx`

```tsx
it('/driver cho tài xế', async () => {
  renderRoute('/driver', { signedInAs: 'driver' })
  expect(await screen.findByText('Chưa có chuyến nào')).toBeInTheDocument()
  expect(screen.getByText('Tài xế')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Sẵn sàng nhận chuyến (sắp có)' })).toBeDisabled()
})
it('/driver sai vai trò → 403', async () => {
  renderRoute('/driver', { signedInAs: 'customer' })
  expect(await screen.findByText('Không có quyền truy cập')).toBeInTheDocument()
})
```

- [ ] **Step 2: Chạy test để thấy fail** — `npx vitest run src/app/routes.test.tsx` → FAIL ở 2 case mới.
- [ ] **Step 3: Implement khu vực Driver và đăng ký route**
- [ ] **Step 4: Chạy test để thấy pass** — `npm test` → PASS; `npm run typecheck; npm run lint` → exit 0.
- [ ] **Step 5: Kiểm tra thủ công** — DevTools iPhone 12/13: thanh đáy không bị che, không cuộn ngang. Nếu có thể, mở bằng iPhone 13 thật qua `npm run dev -- --host` cùng mạng LAN.
- [ ] **Step 6: Commit**

```powershell
cd C:\Projects\TransportationPlatform
git add -- base/src/areas/driver base/src/app/routes.tsx base/src/app/routes.test.tsx
git commit -m "feat(frontend): add mobile-first driver area"
```

---

### Task 11: Hoàn thiện, tài liệu và kiểm chứng toàn bộ

**Mục tiêu:** Một lệnh kiểm chứng tất cả; README cho người mới; xác nhận build tách chunk theo khu vực và deep link hoạt động.

**Files:**
- Create: `base/README.md` (thay README của template)
- Modify: `base/package.json`

**Interfaces:**
- Produces: script `"verify": "npm run typecheck && npm run lint && npm run format:check && npm run test && npm run build"`

- [ ] **Step 1: Thêm script `verify`**

- [ ] **Step 2: Viết `base/README.md`** (tiếng Việt, ngắn gọn): yêu cầu Node 24; các lệnh `npm install`, `npm run dev`, `npm run verify`; bảng scripts; biến môi trường (`VITE_API_BASE_URL`, `API_PROXY_TARGET`, cách dùng `.env.local`, cảnh báo không để secret trong `VITE_`; **production cần reverse proxy hoặc API Gateway định tuyến `/api` tới backend, vì Vite proxy chỉ có ở `npm run dev`**); sơ đồ thư mục `app/areas/shared`; 4 quy ước (hướng import `app → areas → shared`, không dùng `../`, không bọc component Mantine 1-1, `shared/ui` chỉ chứa component ghép); đăng nhập giả lập tại `/login` (chỉ cho phát triển và kiểm thử; `RequireRole` không phải bảo mật); quy tắc lỗi API (chuẩn hóa trong `apiFetch`, notification chỉ từ QueryCache/MutationCache, ý nghĩa các `kind`); trỏ tới spec để xem các quyết định đã trì hoãn.

- [ ] **Step 3: Chạy kiểm chứng tổng**

Run: `npm run verify`
Expected: exit 0; Vitest báo toàn bộ test PASS; `dist/` được tạo.

- [ ] **Step 4: Kiểm tra tách chunk**

Run: `Get-ChildItem dist/assets/*.js | Select-Object Name, Length`
Expected: ngoài chunk chính còn có các chunk riêng cho layout/trang của từng khu vực (ví dụ tên chứa `ProviderLayout`, `DriverLayout`…).
Run: `Select-String -Path dist/index.html -Pattern 'Layout|Page'`
Expected: không khớp dòng nào, tức chunk của khu vực không được tải sẵn trong `index.html` mà chỉ tải khi vào route. Không thêm `build.rollupOptions.output.manualChunks`; nếu chunk chính quá lớn (Vite cảnh báo > 500 kB) thì ghi nhận lại, không tự xử lý trong plan này.

- [ ] **Step 5: Kiểm tra thủ công bản build**

Run: `npm run preview` → mở `/provider` trực tiếp (chưa đăng nhập) → chuyển về `/login?redirectTo=%2Fprovider` → chọn Nhà cung cấp → về `/provider`; F5 vẫn ở `/provider`. Mở `/abc` → 404. Console trình duyệt không có lỗi hay cảnh báo của React Router/Mantine.

- [ ] **Step 6: Commit**

```powershell
cd C:\Projects\TransportationPlatform
git add -- base/README.md base/package.json
git commit -m "docs(frontend): add README and verify script"
```

---

## Acceptance Criteria

1. `npm install` thành công với Node 24; npm từ chối cài khi Node nằm ngoài `>=24 <25` (do `engine-strict`).
2. `npm run verify` exit 0 (typecheck, lint, format:check, test, build).
3. `npm run dev` mở được `/`, `/login`, `/provider`, `/driver`, `/admin`, `/support`, `/account`, và route lạ → 404.
4. Các route khu vực chặn người chưa đăng nhập (chuyển về login kèm `redirectTo`) và người sai vai trò (403).
5. Mỗi khu vực có layout riêng: Customer có bottom nav trên mobile; Driver toàn màn hình với thanh đáy tôn trọng safe-area; Provider/Admin/Supporter có sidebar `AppShell`.
6. Một `MantineProvider` duy nhất; `shared/ui` chỉ chứa `PageHeader`, `EmptyState`, `ErrorFallback`, `FullPageLoader`.
7. Lỗi API (ProblemDetail, HTML, mất mạng) đều thành `ApiError`; lỗi query/mutation hiện notification tiếng Việt.
8. ESLint báo lỗi khi area import area khác, area/shared import `app`, shared import area, hoặc dùng `..` — với cả `import`, `import type`, `export … from` và `import()` động.
9. Bản build có chunk riêng cho từng khu vực.
10. `package.json` chỉ chứa các dependency được liệt kê trong Global Constraints.
11. Không có màn hình hay logic nghiệp vụ.

## Definition of Done

- Mọi checkbox của Task 1–11 đã được đánh dấu.
- Acceptance Criteria 1–11 đều đạt; kết quả `npm run verify` đã được xem tận mắt (không suy đoán).
- Mỗi task một commit trên `main` với message theo Conventional Commits và dòng Co-Authored-By; `git status` sạch; không commit `node_modules`, `dist`, `.env.local`.
- `base/README.md` phản ánh đúng scripts và quy ước.
- Mọi điểm lệch khỏi plan (do phiên bản thư viện…) được ghi chú trong commit message hoặc README.

## Rủi ro và điểm cần lưu ý

| Rủi ro | Ảnh hưởng | Cách xử lý |
|---|---|---|
| Phiên bản thư viện tại thời điểm cài mới hơn plan (Vite, Mantine, React Router, Vitest) khiến API khác | Bước cấu hình không khớp | Làm theo tài liệu của phiên bản đã cài; các test trong plan vẫn là tiêu chí đúng/sai |
| Vitest và Vite lệch major (peer dependency) | `npm i` cảnh báo hoặc test không chạy | Cài phiên bản Vitest tương thích với Vite đã scaffold |
| `create-vite` hỏi thêm câu hỏi tương tác | Scaffold bị treo | Chọn No cho tùy chọn thử nghiệm và "install and start now" |
| `no-restricted-imports` không hỗ trợ `patterns[].regex` | Rule không chạy | Test Task 3 sẽ phát hiện; chuyển sang `group` dạng gitignore với cùng các case test |
| CRLF trên Windows | `prettier --check` báo lỗi hàng loạt | `.gitattributes` `eol=lf` + `.editorconfig` (Task 1, 3) |
| jsdom thiếu `matchMedia`/`ResizeObserver` | Test Mantine lỗi | Mock trong `setup.ts` (Task 4) |
| Lazy route khi load lần đầu sinh cảnh báo HydrateFallback | Console nhiễu | `HydrateFallback: FullPageLoader` ở route gốc (Task 8) |
| Lỗi 401 sau này sẽ hiện notification ở mọi query | Trải nghiệm kém khi có auth thật | Ngoài phạm vi; xử lý khi tích hợp auth (đã trì hoãn trong spec) |
| Auth giả lập bị nhầm là bảo mật | Hiểu sai | README và tiêu đề trang ghi rõ "giả lập"; guard phía client không phải bảo mật, backend luôn phải kiểm tra quyền |
| Commit file tài liệu nhị phân (`.xlsx`, `.drawio.xml`) vào repo | Repo lớn dần | Hiện chấp nhận; cân nhắc Git LFS nếu tài liệu nhị phân tăng nhiều |
