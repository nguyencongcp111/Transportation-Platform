# Transportation Platform – Web

Frontend cho 5 khu vực người dùng: Customer, Provider, Driver, Admin, Supporter. Các quyết định kỹ thuật
nền tảng và những việc được trì hoãn nằm trong
[`docs/superpowers/specs/2026-12-16-vite-base-project-design.md`](../docs/superpowers/specs/2026-12-16-vite-base-project-design.md);
luồng đặt vé xe khách trong
[`docs/coach-booking-design-plan/coach-booking-design.md`](../docs/coach-booking-design-plan/coach-booking-design.md).

Tuần Base có: đăng ký, đăng nhập, hồ sơ và đổi mật khẩu, chuyển khu vực theo vai trò; tìm chuyến xe khách,
danh sách kết quả và chi tiết chuyến (không cần đăng nhập).
Taxi base: đăng ký làm tài xế, hồ sơ và xe, trạng thái duyệt, bật/tắt sẵn sàng; admin duyệt tài xế và đổi bảng giá taxi.

Chạy cùng backend (`base-backend`, xem README ở đó): `npm run dev` proxy `/api` tới API Gateway ở cổng 8080.
Tài khoản mẫu ở profile `local` của backend: `customer@demo.local`, `provider@demo.local`, … mật khẩu `Demo@12345`.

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

| Biến                | Ở đâu                     | Ý nghĩa                                                                                  |
| ------------------- | ------------------------- | ---------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | `.env`, `.env.production` | Base URL của API (mặc định `/api`); thiếu thì app hiện "Lỗi cấu hình" ngay khi khởi động |
| `API_PROXY_TARGET`  | `.env.development`        | Đích của proxy `/api` khi chạy `npm run dev` (không lộ ra trình duyệt)                   |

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
   `ErrorFallback`, `FullPageLoader`, và khung trang ở mục dưới).
5. **Lỗi API:**
   - Chỉ `apiFetch` chuẩn hóa lỗi thành `ApiError` (theo `ProblemDetail` của Spring), kể cả
     response 2xx có body không phải JSON (thường do `/api` chưa được định tuyến).
   - `ApiError.kind`: `network` (0), `unauthorized` (401), `forbidden` (403), `validation`
     (400/422), `server` (≥500), `other`. `getErrorMessage` chuyển thành câu tiếng Việt và không
     hiện chi tiết kỹ thuật của lỗi máy chủ.
   - Notification và log lỗi chỉ phát ra từ `QueryCache`/`MutationCache` của TanStack Query.
     Component không tự gọi `notifications.show` cho lỗi API. Thông báo giống hệt nhau dùng chung
     `id`, nên nhiều query cùng lỗi chỉ hiện một thông báo. Query mà trang tự hiển thị trạng thái lỗi
     (ví dụ kết quả tìm chuyến, chi tiết chuyến) đặt `meta: { errorHandledByPage: true }` để không hiện
     thêm thông báo.
   - Lỗi nghiệp vụ hiển thị tiếng Việt theo `ApiError.code` (ví dụ `authErrorMessage` cho
     `INVALID_CREDENTIALS`, `EMAIL_ALREADY_EXISTS`); `detail` tiếng Anh của backend không hiện ra.
   - Không retry lỗi 4xx; lỗi mạng và 5xx retry tối đa 2 lần.

## Khung trang quản lý (nhà xe, admin)

| Component     | Dùng khi                                                                                                                            |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `PageFrame`   | Mọi trang: tiêu đề và `toolbar` (bộ lọc, thông báo) đứng yên. Đặt `scroll` khi nội dung không phải `ScrollTable`                    |
| `ScrollTable` | Danh sách: tên cột đứng yên, chỉ các hàng cuộn. Đặt `key` theo bộ lọc để đổi bộ lọc thì danh sách về đầu                            |
| `QueryPanel`  | Bọc danh sách: trạng thái đang tải, lỗi, trống                                                                                      |
| `FormDialog`  | Form thêm/sửa trong pop-up. Form dài có địa chỉ riêng là route con của trang danh sách (`/provider/trips/new`), form ngắn thì không |
| `Panel`       | Mảng nền trắng gần đục trên khối nội dung                                                                                           |

- Từ 48em, trang cao đúng bằng màn hình: khối nội dung chiếm 80% vùng nền và chỉ danh sách cuộn. Dưới 48em
  cả trang cuộn như bình thường.
- Trang kết quả tìm chuyến của khách cũng vậy từ 62em: cột lọc đứng yên, chỉ danh sách chuyến cuộn.

## Phiên đăng nhập

- `/login`, `/register`; sau đăng nhập về trang chủ của vai trò ưu tiên
  (`admin` > `supporter` > `provider` > `driver` > `customer`), hoặc về `redirectTo` nếu có.
- Access token (15 phút) **chỉ nằm trong bộ nhớ** (`shared/auth/tokenStore.ts`), không ghi vào
  `localStorage`/`sessionStorage`. Refresh token nằm trong cookie `tp_refresh` `HttpOnly` do backend đặt,
  JavaScript không đọc được.
- Tải lại trang → `AuthProvider` gọi `POST /api/auth/refresh` để khôi phục phiên. `apiFetch` gặp `401` thì làm
  mới một lần rồi gửi lại request; làm mới thất bại → về `/login?redirectTo=...`.
- Refresh token xoay vòng mỗi lần dùng, nên mọi lần làm mới đi qua `refreshSession` (`shared/auth/session.ts`):
  một request cho mỗi tab (single-flight) và khoá Web Locks `tp-auth-refresh` giữa các tab, để hai tab mở cùng
  lúc không dùng lại cùng một token (backend sẽ coi là bị đánh cắp và thu hồi mọi phiên).
- `AuthUser.roles` là mảng; `RequireRole` cho vào nếu có ít nhất một vai trò được phép, nếu không thì chuyển
  về trang chủ của vai trò ưu tiên ở trên. Người có nhiều vai trò
  chuyển khu vực bằng menu trên header (`AreaSwitcher`). `RequireRole` chỉ điều hướng giao diện: backend luôn
  tự kiểm tra quyền.
- Test dùng backend giả `stubAuthServer` (`src/test/authServer.ts`) và `renderRoute(path, { signedInAs })`
  (`src/test/render.tsx`).

## Trang

| Đường dẫn                                        | Quyền                                                | Nội dung                                                                                                     |
| ------------------------------------------------ | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `/`                                              | công khai                                            | Trang chủ khách hàng: form tìm chuyến (điểm đi/đến có gợi ý, ngày đi, số khách)                              |
| `/search?origin=&destination=&date=&passengers=` | công khai                                            | Kết quả tìm chuyến, "Xem thêm", số ghế trống hoặc "Chưa rõ số ghế trống"                                     |
| `/trips/:tripId?origin=&destination=`            | công khai                                            | Chi tiết chuyến: nhà xe, giờ đi/đến, giá theo hạng ghế, điểm đón/trả                                         |
| `/login`, `/register`                            | công khai                                            | Đăng nhập, đăng ký                                                                                           |
| `/account`                                       | đã đăng nhập (chưa đăng nhập thì hiện nút đăng nhập) | Hồ sơ, đăng ký làm tài xế, đổi mật khẩu, đăng xuất                                                           |
| `/driver`                                        | `driver`                                             | Trạng thái hồ sơ (chưa nộp / chờ duyệt / bị từ chối kèm lý do) và công tắc "Sẵn sàng nhận cuốc" khi đã duyệt |
| `/driver/profile`                                | `driver`                                             | Nộp hoặc sửa hồ sơ và xe; chỉ đọc khi đã duyệt                                                               |
| `/admin/drivers`, `/admin/drivers/:driverId`     | `admin`                                              | Duyệt tài xế: danh sách theo trạng thái, duyệt hoặc từ chối kèm lý do                                        |
| `/admin/taxi-fares`                              | `admin`                                              | Bảng giá taxi: mọi phiên bản của các loại xe, thêm bảng giá mới trong pop-up                                 |
| `/provider`, `/admin`, `/support`                | theo vai trò                                         | Khu vực của từng vai trò (trang tổng quan)                                                                   |

Ngày giờ hiển thị theo múi giờ `Asia/Ho_Chi_Minh` (`shared/lib/format.ts`), tiền theo VND.

## Ghi chú phiên bản

- TypeScript được ghim `~6.0.3` vì `typescript-eslint` chưa hỗ trợ TypeScript 7.
- Template create-vite hiện dùng oxlint; dự án dùng ESLint theo quyết định đã chốt.
- React Router 8 (data mode), Mantine 9, TanStack Query 5, Vite 8, Vitest 5.
