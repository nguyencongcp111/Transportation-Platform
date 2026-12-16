# Transportation Platform

Nền tảng vận tải đa phương thức điều phối theo thời gian thực: tìm kiếm, so sánh và đặt xe khách,
limousine, tàu, taxi; tra cứu metro; trợ lý AI. Phục vụ 5 nhóm người dùng: Khách hàng, Nhà cung cấp,
Tài xế, Quản trị viên và Nhân viên hỗ trợ.

| Thư mục | Nội dung |
| --- | --- |
| [`base-frontend/`](base-frontend/README.md) | React + TypeScript + Vite, Mantine, React Router, TanStack Query |
| [`base-backend/`](base-backend/README.md) | Java 21, Spring Boot 4.2, Spring Cloud Gateway, Spring Security, PostgreSQL, Flyway; gateway, identity, transport, booking |
| [`docs/`](docs/) | Tài liệu sản phẩm, sơ đồ, thiết kế và kế hoạch triển khai |

Tài liệu chính:

- Định nghĩa sản phẩm (Phase 0): [`docs/product/transportation-platform-phase-0-product-definition.md`](docs/product/transportation-platform-phase-0-product-definition.md)
- Frontend Base Design: [`docs/superpowers/specs/2026-12-16-vite-base-project-design.md`](docs/superpowers/specs/2026-12-16-vite-base-project-design.md)
- Backend Base Design: [`docs/backend-base-design-plan/backend-base-design.md`](docs/backend-base-design-plan/backend-base-design.md)
- Đặt vé xe khách: [`docs/coach-booking-design-plan/coach-booking-design.md`](docs/coach-booking-design-plan/coach-booking-design.md),
  [ADR-002](docs/architecture/decisions/ADR-002-transport-and-booking-service-boundaries.md),
  kế hoạch Sprint 1: [`docs/coach-booking-design-plan/sprint-1-implementation-plan.md`](docs/coach-booking-design-plan/sprint-1-implementation-plan.md)

Trạng thái (Sprint 1): đăng ký, đăng nhập JWT, hồ sơ, phân quyền theo vai trò; tìm chuyến xe khách và xem
chi tiết chuyến với số ghế trống thật. Chạy local: PostgreSQL bằng Docker, bốn service backend và
`npm run dev` (xem README của từng thư mục).

CI: GitHub Actions chạy `Frontend CI` khi `base-frontend/**` thay đổi và `Backend CI` khi `base-backend/**` thay đổi.
