# Vite Frontend Foundation – Design

> **Trạng thái:** Đã xác nhận trong buổi brainstorming ngày 2026-12-16
> **Phạm vi:** Nền tảng kỹ thuật frontend (`base/`), chưa có chức năng nghiệp vụ
> **Bối cảnh:** `docs/product/transportation-platform-phase-0-product-definition.md`

## 1. Mục đích

Tạo một Vite Base Project để sprint nghiệp vụ đầu tiên (Customer tìm chuyến xe khách/limousine – MVP mục 7.1) có thể bắt đầu ngay mà không phải dựng lại nền. Dự án do một người phát triển (Solo Developer), sprint 1 tuần.

## 2. Mục tiêu / Phi mục tiêu / Phản mục tiêu

**Mục tiêu**
- Ứng dụng chạy được `dev`, `build`, `preview`, `lint`, `typecheck`, `test`.
- 5 khu vực (Customer, Provider, Driver, Admin, Supporter) có layout riêng và trang placeholder.
- Nền UI (Mantine + theme), API client, server-state, cấu hình môi trường, xử lý lỗi, log đã sẵn sàng.

**Phi mục tiêu**
- Không có màn hình hoặc logic nghiệp vụ (tìm chuyến, đặt vé, dispatch…).
- Không có auth thật: đăng nhập là giả lập để chuyển vai trò khi phát triển.
- Không có bản đồ, realtime, i18n, dark mode, PWA, CI/CD, Docker.

**Phản mục tiêu** (chạy được nhưng vẫn là thất bại)
- Bọc lại từng component Mantine (`AppButton`, `AppInput`…) chỉ để "có design system".
- Tạo 5 bộ UI hoặc 5 ứng dụng frontend độc lập.
- Cài sẵn thư viện "để dành" khi chưa có use case.
- Các area import lẫn nhau.

## 3. Ràng buộc

- ReactJS + Vite + ESLint (đã chọn trong Phase 0).
- Node.js 24, npm.
- Backend Java 21 / Spring Boot microservices, lỗi theo `ProblemDetail` (RFC 9457) qua API gateway.
- Giao diện tiếng Việt.
- Driver dùng trên điện thoại (thiết bị kiểm thử: iPhone 13).

## 4. Các phương án đã cân nhắc

**Tổ chức ứng dụng**
- **A. Một ứng dụng, chia khu vực theo route** ← *đã chọn*: đơn giản nhất cho Solo Developer, một lần build/deploy; lazy-load giải quyết bundle; ranh giới thư mục giữ khả năng tách sau.
- B. Monorepo nhiều app: tách bạch nhưng cấu hình workspace quá sớm.
- C. Web app + app Driver riêng: chỉ đáng làm khi tới phase Taxi.

**Thư viện UI**
- Ant Design: nhiều component dashboard nhất, nhưng nặng và phần Customer dễ trông như trang quản trị.
- Tailwind + shadcn/ui: linh hoạt cho Customer, nhưng phải tự ghép bảng/form/date.
- **Mantine** ← *đã chọn*: đủ component dashboard, hiện đại, theme mạnh – phù hợp Hybrid UI.

**Ngôn ngữ:** **TypeScript strict** (thay vì JS) – nhiều DTO từ backend Java.
**Routing:** **React Router v7 data mode** (thay vì TanStack Router – setup nặng; RR framework mode – chỉ cần cho SSR).
**HTTP:** **fetch wrapper mỏng** (thay vì axios – không cần thiết).
**State:** **TanStack Query** cho server state + Context/useState cho client state (Zustand/Redux – chưa cần).
**Lint/format:** **ESLint + Prettier** (Biome – trùng vai trò ESLint đã chọn).

## 5. Thiết kế đã quyết định

### 5.1 UI Architecture – "One Design System, Multiple User Experiences"
- Một `MantineProvider` với một theme. **Design System thể hiện qua theme** (màu, font, radius, `defaultProps` của component). Các area import component trực tiếp từ `@mantine/core`.
- `src/shared/ui` chỉ chứa **component ghép có ngữ nghĩa dự án**: `PageHeader`, `EmptyState`, `ErrorFallback`, `FullPageLoader`.
- Style riêng: **CSS Modules** + biến CSS của Mantine. Không dùng Tailwind.
- Mỗi area **tự sở hữu layout và navigation**:
  - Customer: header + bottom nav trên mobile, nội dung dạng card, không sidebar, mobile-first.
  - Driver: toàn màn hình, thanh thao tác lớn ở đáy (tôn trọng safe-area iPhone), không sidebar.
  - Provider / Admin / Supporter: `AppShell` với sidebar + header. Mỗi area tự viết layout; chỉ gộp thành shell chung nếu sau vài sprint vẫn giống nhau.
- Không theme riêng cho từng area; nếu cần màu nhấn riêng thì dùng biến CSS trong phạm vi layout của area đó.

### 5.2 Định tuyến
- Routes: `/` (Customer, công khai), `/provider`, `/driver`, `/admin`, `/support` (bảo vệ bằng `RequireRole`), `/login` (đăng nhập giả lập), `*` (404).
- Mỗi area lazy-load. Area export route object không có path; `app` quyết định path và guard.
- `errorElement` ở route gốc và ở từng area.

### 5.3 Cấu trúc thư mục
```
base/src/
├── main.tsx
├── app/        AppProviders, routes, router, RequireRole, pages (Login, NotFound, Forbidden, RouteError)
├── areas/      customer | provider | driver | admin | support  (layout, routes, pages, components)
├── shared/     theme, ui, api, auth, config, lib
└── test/       setup, render helpers
```
Hướng import một chiều: `app → areas → shared`. Các area không import lẫn nhau; ép bằng ESLint `no-restricted-imports`.

### 5.4 API & dữ liệu
- `fetch` wrapper: baseURL từ env, JSON vào/ra, chuẩn hóa lỗi thành `ApiError` theo `ProblemDetail`, có điểm gắn header `Authorization`.
- Vite dev proxy `/api` → API gateway (mặc định `http://localhost:8080`).
- TanStack Query: không retry lỗi 4xx, lỗi query/mutation báo qua Mantine Notifications.

### 5.5 Môi trường
- Biến client có tiền tố `VITE_`, được kiểm tra khi khởi động trong `shared/config/env.ts`. Không bao giờ chứa secret.
- Có `.env.example` được commit.

### 5.6 Chất lượng mã
- ESLint flat config (template Vite) + Prettier + `eslint-config-prettier` + `.editorconfig`.
- Vitest + React Testing Library + jsdom.
- Scripts: `dev`, `build`, `preview`, `lint`, `format`, `test`, `typecheck`. Alias `@/` → `src`.
- Git khởi tạo ở thư mục gốc dự án.

### 5.7 Lỗi & log
- `errorElement` theo route, `ApiError` thống nhất, lỗi API hiện qua Mantine Notifications.
- `logger` mỏng bọc `console`; `debug`/`info` tắt ở production.

### 5.8 Dependencies
- Runtime: `react`, `react-dom`, `react-router`, `@mantine/core`, `@mantine/hooks`, `@mantine/notifications`, `@tabler/icons-react`, `@tanstack/react-query`.
- Dev: dependency của template Vite; `postcss`, `postcss-preset-mantine`, `postcss-simple-vars`; `prettier`, `eslint-config-prettier`; `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`.

## 6. Trì hoãn đến khi có use case

| Vấn đề | Khi nào |
|---|---|
| Lưu token, refresh, Spring Security | Backend chốt cơ chế auth |
| Sinh type từ OpenAPI | Có API contract đầu tiên |
| `@mantine/dates` + `dayjs`, `@mantine/charts`, bảng nâng cao | Sprint đầu tiên cần |
| MapLibre GL JS | Phase journey planning / taxi |
| WebSocket/STOMP | Phase taxi hoặc support chat |
| Zustand | Có state realtime dùng chung nhiều màn hình |
| Dark mode, màu nhấn theo area | Có thiết kế cụ thể |
| i18n | Có nhu cầu đa ngôn ngữ |
| PWA / tách app Driver | Phase taxi |
| MSW, Playwright, Sentry, Husky, Docker/Nginx, GitHub Actions | Có use case tương ứng |
| Gộp layout dashboard thành shell chung | Sau vài sprint nếu vẫn giống nhau |

## 7. Để lại cho người triển khai
- Màu chủ đạo, nội dung placeholder, icon cụ thể, cách trình bày chi tiết của từng layout trong khuôn khổ 5.1.
- Phiên bản cụ thể của từng package: dùng bản ổn định mới nhất tại thời điểm cài đặt.
