# Transportation Platform – Web (Vite Base Project)

Nền tảng frontend cho 5 khu vực người dùng: Customer, Provider, Driver, Admin, Supporter.
Chưa có chức năng nghiệp vụ. Các quyết định kỹ thuật và những việc được trì hoãn nằm trong
[`docs/superpowers/specs/2026-12-16-vite-base-project-design.md`](../docs/superpowers/specs/2026-12-16-vite-base-project-design.md).

## Yêu cầu

- Node.js 24 (`.nvmrc`; `engines: >=24 <25`, npm sẽ từ chối cài ở phiên bản khác)
- npm

```bash
npm install
npm run dev       # http://localhost:5173
npm run verify    # typecheck + lint + format:check + test + build
```

## Scripts

| Script                  | Việc làm                                         |
| ----------------------- | ------------------------------------------------ |
| `dev`                   | Vite dev server, proxy `/api` tới API Gateway    |
| `build`                 | `tsc -b` rồi `vite build` ra `dist/`             |
| `preview`               | Chạy thử bản build                               |
| `typecheck`             | Kiểm tra TypeScript (strict)                     |
| `lint`                  | ESLint (gồm cả ranh giới import)                 |
| `format`/`format:check` | Prettier                                         |
| `test`/`test:watch`     | Vitest + React Testing Library                   |
| `verify`                | Chạy tất cả các bước trên, dùng trước khi commit |

## Biến môi trường

| Biến                    | Ở đâu                                        | Ý nghĩa                                                                                  |
| ----------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`     | `.env`, `.env.production`                    | Base URL của API (mặc định `/api`); thiếu thì app hiện "Lỗi cấu hình" ngay khi khởi động |
| `VITE_ENABLE_MOCK_AUTH` | `.env` (`true`), `.env.production` (`false`) | Bật đăng nhập giả lập tại `/login`; chỉ giá trị `true` mới bật                           |
| `API_PROXY_TARGET`      | `.env.development`                           | Đích của proxy `/api` khi chạy `npm run dev` (không lộ ra trình duyệt)                   |

- Ghi đè trên máy cá nhân bằng `.env.local` (không commit). Xem `.env.example`.
- **Mọi biến `VITE_*` đều nằm trong bundle gửi xuống trình duyệt: không bao giờ đặt secret.**
- **Production:** Vite proxy chỉ tồn tại ở `npm run dev`. Khi deploy, reverse proxy (ví dụ Nginx)
  hoặc API Gateway phải định tuyến `/api` tới backend, và phục vụ `index.html` cho mọi route của SPA.

## Cấu trúc

```
src/
├── main.tsx
├── app/      providers, routes, router, RequireRole, trang Login/404/403/lỗi
├── areas/    customer | provider | driver | admin | support – mỗi area tự có layout, routes, pages
├── shared/   theme, ui, api, auth, config, lib
└── test/     setup và helper render
```

## Quy ước

1. **Hướng import: `app → areas → shared`.** Các area không import lẫn nhau; `shared` không import
   `app`/`areas`; chỉ file `*.test.*` được import `@/test`. ESLint chặn cả `import`, `import type`,
   `export … from`, `import()` động (phải là chuỗi cố định), `typeof import()`, `import.meta.glob`
   trong areas/shared, và các cách viết đường dẫn lách luật (`@/./`, `@//`, dấu `\`).
2. **Không dùng `..` trong đường dẫn import**: dùng `./` (cùng thư mục) hoặc alias `@/`.
3. **Design System là theme** (`shared/theme/theme.ts`). Import component trực tiếp từ
   `@mantine/core`; không bọc lại component Mantine 1-1. Style riêng dùng CSS Modules.
4. **`shared/ui` chỉ chứa component ghép có ngữ nghĩa dự án** (`PageHeader`, `EmptyState`,
   `ErrorFallback`, `FullPageLoader`).
5. **Lỗi API:**
   - Chỉ `apiFetch` chuẩn hóa lỗi thành `ApiError` (theo `ProblemDetail` của Spring), kể cả
     response 2xx có body không phải JSON (thường do `/api` chưa được định tuyến).
   - `ApiError.kind`: `network` (0), `unauthorized` (401), `forbidden` (403), `validation`
     (400/422), `server` (≥500), `other`. `getErrorMessage` chuyển thành câu tiếng Việt và không
     hiện chi tiết kỹ thuật của lỗi máy chủ.
   - Notification và log lỗi chỉ phát ra từ `QueryCache`/`MutationCache` của TanStack Query.
     Component không tự gọi `notifications.show` cho lỗi API. Thông báo giống hệt nhau dùng chung
     `id`, nên nhiều query cùng lỗi chỉ hiện một thông báo.
   - Không retry lỗi 4xx; lỗi mạng và 5xx retry tối đa 2 lần.

## Đăng nhập giả lập

Vào `/login` để chọn một trong 5 vai trò; lựa chọn được giữ trong `sessionStorage` của phiên
trình duyệt. **Chỉ dùng cho phát triển và kiểm thử:** bản build production tắt hẳn (không ai đăng
nhập được) trừ khi đặt `VITE_ENABLE_MOCK_AUTH=true`, ví dụ trong `.env.production.local` để thử
`npm run preview` trên máy. `RequireRole` chỉ điều hướng giao diện,
không phải cơ chế bảo mật: backend luôn phải tự kiểm tra quyền. Khi tích hợp auth thật, thay phần
thân `AuthProvider` và giữ nguyên `AuthContextValue`.

## Ghi chú phiên bản

- TypeScript được ghim `~6.0.3` vì `typescript-eslint` chưa hỗ trợ TypeScript 7.
- Template create-vite hiện dùng oxlint; dự án dùng ESLint theo quyết định đã chốt.
- React Router 8 (data mode), Mantine 9, TanStack Query 5, Vite 8, Vitest 5.
