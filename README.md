# Transportation Platform

> Nền tảng vận tải đa phương thức điều phối theo thời gian thực: tìm kiếm, so sánh và đặt xe khách, limousine, tàu, taxi; tra cứu metro; lập hành trình kết hợp và trợ lý du lịch AI.

![Status](https://img.shields.io/badge/status-MVP%20done-blue)
![Java](https://img.shields.io/badge/Java-21-007396?logo=openjdk)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F?logo=springboot)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![Node.js](https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-19-4169E1?logo=postgresql)

## Mục lục

- [1. Giới thiệu](#1-giới-thiệu)
- [2. Tính năng chính](#2-tính-năng-chính)
- [3. Phạm vi MVP](#3-phạm-vi-mvp)
- [4. Kiến trúc](#4-kiến-trúc)
- [5. Tech stack](#5-tech-stack)
- [6. Cấu trúc repository](#6-cấu-trúc-repository)
- [7. Bắt đầu nhanh](#7-bắt-đầu-nhanh)
- [8. Quy ước phát triển](#8-quy-ước-phát-triển)
- [9. Kiểm thử](#9-kiểm-thử)
- [10. Bảo mật và quyền riêng tư](#10-bảo-mật-và-quyền-riêng-tư)
- [11. Lộ trình](#11-lộ-trình)
- [12. Rủi ro và câu hỏi còn mở](#12-rủi-ro-và-câu-hỏi-còn-mở)
- [13. Tài liệu](#13-tài-liệu)
- [14. Đóng góp](#14-đóng-góp)
- [15. Đội ngũ](#15-đội-ngũ)
- [16. Giấy phép](#16-giấy-phép)

---

## 1. Giới thiệu

**Transportation Platform** đi theo mô hình **Hybrid**:

- Kết nối các nhà cung cấp vận tải bên ngoài: nhà xe khách, hãng limousine, đường sắt, metro và hãng taxi đối tác.
- Tự vận hành dịch vụ taxi với tài xế đăng ký trực tiếp trên nền tảng. Tài xế của hãng taxi đối tác cũng dùng chính app tài xế của nền tảng.
- Cho khách một trải nghiệm thống nhất: tìm kiếm, so sánh, đặt chỗ, thanh toán và quản lý hành trình.

Lát cắt MVP đầu tiên là **đặt vé xe khách và limousine theo chuyến cố định** (UCBus01–UCBus05). Luồng này phải giải quyết an toàn các bài toán *reliable booking*: tranh chấp ghế, giữ chỗ có thời hạn, kết quả thanh toán đến muộn hoặc lặp, và hoàn tiền.

```
Tìm chuyến → Giữ ghế (10 phút) → Nhập hành khách → Thanh toán (giả lập) → Nhận mã vé → Huỷ / hoàn tiền theo chính sách
```

### Vai trò người dùng

| Vai trò | Mã vai trò | Cách đăng nhập | Khu vực giao diện |
|---|---|---|---|
| Khách vãng lai | (không có) | Không cần đăng nhập để tìm chuyến và xem chi tiết chuyến | `/`, `/search`, `/trips/:tripId` |
| Khách hàng | `customer` | Tự đăng ký bằng email và mật khẩu | `/`, `/account` |
| Nhà cung cấp (nhà xe, hãng taxi) | `provider` | Tài khoản được cấp vai trò khi quản trị viên duyệt hồ sơ nhà cung cấp | `/provider` |
| Tài xế | `driver` | Khách hàng bấm "Đăng ký làm tài xế" ở trang tài khoản, nộp hồ sơ và xe; chạy được sau khi quản trị viên duyệt | `/driver`, `/driver/profile` |
| Quản trị viên | `admin` | Tài khoản nội bộ | `/admin` |
| Nhân viên hỗ trợ | `supporter` | Tài khoản nội bộ | `/support` |

Một người có thể có nhiều vai trò và chuyển khu vực bằng menu trên header. Sau khi đăng nhập, người dùng được đưa về khu vực của vai trò ưu tiên: `admin` > `supporter` > `provider` > `driver` > `customer`.

## 2. Tính năng chính

| # | Nhóm tính năng | Nội dung | Trạng thái |
|---|---|---|---|
| 1 | Tài khoản và phân quyền | Đăng ký, đăng nhập JWT, hồ sơ, đổi mật khẩu, phân quyền theo vai trò | **Đã có** (Base) |
| 2 | Tìm chuyến xe khách | Gợi ý điểm dừng, tìm theo ngày và số khách, số ghế trống thật, chi tiết chuyến | **Đã có** (Base) |
| 1b | Quản lý tài khoản | Admin tìm, khoá/mở khoá tài khoản, gán vai trò `admin`/`supporter`, xem nhật ký thao tác | **Đã có** (Sprint 1) |
| 2b | Lọc và so sánh chuyến | Lọc theo nhà xe, loại xe, khung giờ, khoảng giá; sắp xếp; so sánh 2–3 chuyến | **Đã có** (Sprint 1) |
| 3 | Quản lý của nhà xe | Đăng ký nhà xe và admin duyệt hồ sơ (cấp vai trò `provider`, chính sách huỷ mặc định) | **Đã có** (Sprint 1) |
| 3b | Quản lý của nhà xe | Tuyến và thứ tự điểm đón/trả; hạng ghế, loại xe (xe khách/limousine), sơ đồ ghế từ mẫu, xe | **Đã có** (Sprint 1) |
| 3c | Quản lý của nhà xe | Chuyến theo ngày hoặc lịch lặp, giá theo hạng ghế, chặn xe trùng lịch, mở/đóng bán | **Đã có** (Sprint 1) |
| 4 | Đặt vé và thanh toán | Sơ đồ ghế, giữ ghế, tạo đơn, thanh toán QR qua cổng giả lập, mã vé | Sprint 2 |
| 5 | Huỷ vé và hoàn tiền | Huỷ theo chính sách của nhà xe, nhà xe huỷ cả chuyến, hoàn tiền, thông báo, báo cáo | Sprint 3 |
| 6 | Tàu hoả và metro | Đặt vé tàu từ nhà cung cấp giả lập; tra cứu tuyến, ga, giá vé và tìm đường metro (theo Hanoi Metro) | Sprint 4 |
| 7 | Taxi | Nền taxi: đăng ký tài xế, hồ sơ và xe, admin duyệt, bật/tắt sẵn sàng, loại xe chuẩn và bảng giá | **Đã có** (Base) |
| 7b | Taxi – cuốc xe | Ước tính cước, mời tài xế theo đợt, nhận/từ chối cuốc, theo dõi chuyến, thanh toán QR hoặc tiền mặt | Sprint 5 |
| 8 | Hành trình kết hợp | Tìm kiếm hợp nhất các phương tiện, ghép nhiều chặng, gợi ý nhanh nhất / rẻ nhất / ít chuyển tuyến | Sprint 6 |
| 9 | AI | Dự đoán và gợi ý giá vé, trợ lý du lịch bằng ngôn ngữ tự nhiên | Sprint 7 |
| 10 | Đánh giá và hỗ trợ | Đánh giá chuyến đi, xử lý phản ánh, yêu cầu hỗ trợ có chat với nhân viên | Theo Product Definition, chưa xếp sprint |
| 11 | Mã giảm giá, đối soát | Mã giảm giá toàn nền tảng, hoa hồng và đối soát với nhà xe, tài xế | Quy tắc đã chốt, triển khai sau |

### Luồng đặt vé xe khách (UCBus01–UCBus05)

1. **UCBus01 – Tìm chuyến**: khách nhập điểm đi, điểm đến, ngày đi, số khách; hệ thống trả danh sách chuyến đang mở bán kèm số ghế trống, cho lọc và sắp xếp.
2. **UCBus02 – Đặt vé**: khách chọn ghế cụ thể trên sơ đồ ghế; hệ thống giữ ghế 10 phút, khách nhập hành khách và điểm đón/trả, rồi tạo đơn ở trạng thái chờ thanh toán.
3. **UCBus03 – Thanh toán**: thanh toán QR qua cổng thanh toán giả lập; thành công thì xác nhận đơn và cấp mã vé, thất bại thì cho thử lại khi còn hạn giữ chỗ.
4. **UCBus04 – Khách huỷ vé**: hệ thống tính số tiền hoàn theo mốc giờ và tỷ lệ của nhà xe, khách xác nhận, ghế được mở bán lại, tiền hoàn qua cổng giả lập.
5. **UCBus05 – Nhà xe huỷ chuyến**: mọi đơn đã thanh toán của chuyến được hoàn 100%.

### Quy tắc nghiệp vụ chính

- **Không bao giờ bán một ghế cho hai đơn.** Giữ ghế dùng transaction và khoá PostgreSQL trong `booking-service`.
- Giữ ghế **10 phút**, mỗi khách chỉ có một lượt giữ đang hoạt động cho mỗi chuyến, tối đa **5 hành khách** mỗi đơn.
- Tiền về sau khi đơn đã hết hạn thì **luôn hoàn 100%**, không khôi phục đơn. Hạn thanh toán ở cổng sớm hơn hạn giữ chỗ một phút.
- Khách đã trả tiền thì phải có vé, hoặc được hoàn tiền tự động. Không hoàn tiền hai lần cho cùng một khoản thanh toán.
- Mọi thao tác có thể bị gửi lặp đều idempotent; mọi lời gọi tới hệ thống bên ngoài đều thử lại được.
- Chuyến đã huỷ không bao giờ quay lại trạng thái mở bán.
- Giá vé, điểm dừng và chính sách huỷ được **chốt (snapshot) khi mở bán**; MVP không cho đổi xe hay sơ đồ ghế sau khi mở bán.

## 3. Phạm vi MVP

MVP gồm tuần Base và Sprint 1–3 (đặt vé xe khách và limousine). Để vừa sức một Solo Developer, một số phần được đơn giản hoá:

| Hạng mục | Cách xử lý trong MVP |
|---|---|
| Thanh toán thật | **Cổng thanh toán giả lập** (`payment-gateway-simulator`), chạy local và test |
| Phương thức thanh toán | Chỉ QR; chuyển khoản ngân hàng để sau (`Payment.method` là enum để mở rộng) |
| Ví trong ứng dụng | Không có; tiền hoàn về đúng phương thức đã thanh toán |
| Mã giảm giá | Quy tắc đã chốt, mô hình để sẵn chỗ (`discountAmount = 0`), triển khai sau |
| Tuỳ chọn dịch vụ, giá cộng thêm | Để sau (`ServiceOption`, `BookingOption`) |
| Đối soát, hoa hồng | Để sau; lý do hoàn tiền đã được lưu để dùng về sau |
| Thông báo, email | Thiết kế riêng ở Sprint 3; trước đó trạng thái đơn là nguồn thông tin |
| Message broker, Outbox, tracing | Không dùng; gọi đồng bộ giữa các service kèm thử lại |
| Metro | Chỉ tra cứu, không bán vé; dữ liệu nhập tay theo thông tin công khai của Hanoi Metro |
| Taxi đối tác | Tài xế của hãng đối tác dùng chính app tài xế của nền tảng, không tích hợp API |

Ngoài phạm vi MVP: đặt nhiều chặng trong một lần thanh toán, đổi lịch chuyến, đổi xe, huỷ một phần chuyến.

## 4. Kiến trúc

Microservices tăng dần theo nhu cầu: 1 API Gateway và các service nghiệp vụ, mỗi service một database PostgreSQL riêng, cùng 1 frontend SPA.

```mermaid
flowchart LR
    FE["base-frontend (React SPA) :5173"] -->|"/api/**"| GW["api-gateway :8080"]
    GW -->|"/api/auth/**, /api/users/**"| ID["identity-service :8081"]
    GW -->|"/api/trips/**, /api/stops/**, /api/providers/**, /api/routes/**, /api/vehicles/**"| TS["transport-service :8082"]
    GW -->|"/api/trips/*/seats, /api/holds/**, /api/bookings/**, /api/payment-callbacks/**"| BS["booking-service :8083"]
    GW -->|"/api/drivers/**, /api/taxi/**"| RS["ride-service :8084"]
    TS -->|"/internal/** + X-Internal-Token"| BS
    GW -->|"/api/simulator/**"| SIM
    BS -->|"tạo thanh toán"| SIM["payment-gateway-simulator :8090"]
    SIM -->|"callback có chữ ký qua gateway"| GW
    ID -. "JWKS" .-> TS
    ID -. "JWKS" .-> BS
    ID -->|"JWKS"| RS
    ID --- IDB[("identity_db")]
    TS --- TDB[("transport_db")]
    BS --- BDB[("booking_db")]
    RS --- RDB[("ride_db")]
```

Đường liền là phần đã chạy, đường đứt là phần đã thiết kế cho các sprint sau. Frontend gọi mọi API qua gateway. Mỗi service tự xác minh JWT bằng JWKS của `identity-service` và tự kiểm tra quyền. **Frontend và gateway không phải lớp bảo vệ duy nhất.**

### Danh sách service

| Service | Cổng | Database | Trách nhiệm | Trạng thái |
|---|---|---|---|---|
| `api-gateway` | 8080 | Không có | Điểm vào duy nhất `/api/**`, định tuyến theo resource, request ID, lỗi tại gateway | Đã có |
| `identity-service` | 8081 | `identity_db` | Đăng ký, đăng nhập (JWT RS256), refresh token, hồ sơ, vai trò, JWKS | Đã có |
| `transport-service` | 8082 | `transport_db` | Nhà xe, tuyến, điểm dừng, xe và sơ đồ ghế, chuyến, mở bán, tìm chuyến, gợi ý điểm, huỷ chuyến | Đã có (tìm chuyến, chi tiết, gợi ý) |
| `booking-service` | 8083 | `booking_db` | Kho ghế theo chuyến (`TripInventory`, `TripSeat`, `InventoryHold`), đơn, thanh toán, hoàn tiền | Đã có (kho ghế, giữ chỗ, đơn, thanh toán; hoàn tiền mới ghi nhận) |
| `ride-service` | 8084 | `ride_db` | Taxi: hồ sơ tài xế và xe, duyệt tài xế, sẵn sàng, loại xe chuẩn và bảng giá; sau này cuốc xe, điều phối, vị trí, thanh toán cuốc | Đã có (taxi base) |
| `payment-gateway-simulator` | 8090 | Lưu trong bộ nhớ | Giả lập cổng thanh toán: tạo thanh toán, hoàn tiền, gửi callback có chữ ký | Đã có (chưa có hoàn tiền) |

### Quy tắc giao tiếp giữa các service

- **REST đồng bộ** bằng `RestClient`, có timeout, gọi thẳng giữa các service (không qua gateway) và chuyển tiếp `X-Request-Id`.
- **API nội bộ** nằm dưới `/internal/**`, **không có route ở gateway** (gọi qua gateway trả `404 ROUTE_NOT_FOUND`). Bên gọi phải gửi secret riêng trong header `X-Internal-Token`.
- **Tìm chuyến**: `transport-service` gọi `booking-service` theo lô để lấy số ghế trống. Khi booking không phản hồi, kết quả tìm vẫn trả về với `availabilityKnown: false` và không lọc theo số khách.
- **Mở bán**: `transport-service` gọi API nội bộ của `booking-service` để khởi tạo kho ghế (idempotent).
- **Sở hữu dữ liệu**: mỗi service chỉ truy cập database của mình, không tạo foreign key xuyên service, tham chiếu bằng ID.
- **Không có module dùng chung** giữa các service; mỗi service tự có Problem Details, `RequestIdFilter` và client nội bộ.
- Job nền dùng `@Scheduled`, có lease trong database để an toàn khi chạy nhiều instance.

### Quyết định kiến trúc chính

| Mã | Quyết định |
|---|---|
| D01 | Microservices tăng dần: chỉ thêm service khi có use case cụ thể |
| D02 | Java 21, Spring Boot 4.2, Spring Cloud 2026.0; Maven multi-module có Maven Wrapper, version dependency chỉ khai báo ở `pom.xml` gốc |
| D03 | Mỗi service có database và user PostgreSQL riêng (không phải superuser); schema chỉ đổi qua Flyway, Hibernate `ddl-auto: validate` |
| D04 | Tách `transport-service` (danh mục, chuyến, sơ đồ ghế) và `booking-service` (kho ghế theo chuyến, đơn, thanh toán) |
| D05 | Thanh toán nằm trong `booking-service` ở giai đoạn đầu, nhưng thanh toán và đơn là hai khái niệm miền tách biệt |
| D06 | Kho ghế `TripSeat` được khởi tạo khi nhà xe mở bán chuyến; chuyến đã huỷ không mở bán lại |
| D07 | Số ghế trống khi tìm chuyến lấy bằng API đồng bộ theo lô |
| D08 | Một enum `TripStatus` duy nhất cho trạng thái chuyến |
| D09 | Access token JWT RS256, mỗi service tự xác minh qua JWKS; chỉ `identity-service` phát token |
| D10 | Gọi nội bộ xác thực bằng secret riêng theo bên gọi (`X-Internal-Token`) |
| D11 | Nhà xe huỷ chuyến: gọi đồng bộ API nội bộ có thử lại, trạng thái trung gian `CANCELLING` |
| D12 | Cổng thanh toán giả lập là một ứng dụng riêng |
| D13 | Monorepo; CI bằng GitHub Actions, tách workflow frontend và backend |
| D14 | Taxi là domain riêng trong `ride-service` (ADR-003); vai trò `driver` cấp khi tự đăng ký, việc được chạy do ride-service duyệt |

Chi tiết và lý do nằm trong [ADR-002](docs/architecture/decisions/ADR-002-transport-and-booking-service-boundaries.md), [ADR-003](docs/architecture/decisions/ADR-003-ride-service-and-taxi-base.md) và [Coach Booking Design](docs/coach-booking-design-plan/coach-booking-design.md). Thay đổi kiến trúc sau khi chốt phải được ghi thành ADR mới trong `docs/architecture/decisions/`.

## 5. Tech stack

| Lớp | Công nghệ |
|---|---|
| **Backend** | Java 21, Spring Boot 4.2, Spring Web MVC, Spring Security, Spring Data JPA, Jakarta Validation, Flyway, Spring Boot Actuator, Maven + Maven Wrapper |
| **API Gateway** | Spring Cloud Gateway Server WebFlux (Spring Cloud 2026.0) |
| **Dữ liệu** | PostgreSQL (image `postgres:19-alpine`), Flyway migration theo từng service |
| **Bảo mật** | JWT RS256 + JWKS, refresh token xoay vòng trong cookie `HttpOnly`, BCrypt |
| **Frontend** | React 19, TypeScript 6.0, Vite 8, Mantine 9, React Router 8 (data mode), TanStack Query 5, CSS Modules |
| **Chất lượng code** | ESLint (gồm ranh giới import), Prettier, TypeScript strict |
| **Kiểm thử** | JUnit 5, Spring Boot Test, Testcontainers, Vitest 5, React Testing Library |
| **Hạ tầng và DevOps** | Docker Compose (PostgreSQL local), GitHub Actions |
| **Quản lý dự án** | Agile-Scrum (Solo Developer, sprint 1 tuần), GitHub Projects + Issues, Notion |

Không dùng Lombok hay MapStruct. DTO dùng Java `record`, không trả JPA entity ra API.

Công nghệ chỉ thêm khi có use case cụ thể (không cài trước để dự phòng): springdoc OpenAPI, RabbitMQ (thông báo, sự kiện bất đồng bộ), Redis, WebSocket/STOMP (theo dõi taxi, hỗ trợ trực tuyến), PostGIS (taxi, lập hành trình), Resilience4j, Micrometer Tracing, Prometheus và Grafana, Dockerfile cho ứng dụng. Phần AI dự kiến dùng thuật toán đồ thị (Dijkstra, A*), scikit-learn cho dự đoán giá và Spring AI hoặc LangChain4j cho trợ lý.

## 6. Cấu trúc repository

```
TransportationPlatform/
├── base-backend/                    # Backend Java (Maven multi-module)
│   ├── pom.xml                      # Parent + aggregator: chỉ quản lý version và plugin
│   ├── mvnw, mvnw.cmd, .mvn/        # Maven Wrapper
│   ├── docker-compose.yml           # Chỉ PostgreSQL cho môi trường local
│   ├── docker/postgres/init/        # Tạo database và user cho từng service
│   ├── api-gateway/
│   ├── payment-gateway-simulator/   # Cổng thanh toán giả lập
│   └── services/
│       ├── identity-service/        # com.transportation.identity
│       ├── transport-service/       # com.transportation.transport
│       ├── booking-service/         # com.transportation.booking
│       └── ride-service/            # com.transportation.ride
├── base-frontend/                   # React SPA (Vite, TypeScript, Mantine)
│   └── src/
│       ├── app/                     # Providers, routes, router, RequireRole, trang lỗi
│       ├── areas/                   # customer | provider | driver | admin | support
│       ├── shared/                  # theme, ui, api, auth, config, lib
│       └── test/                    # Setup và helper cho test
├── docs/
│   ├── product/                     # Product Definition, ý tưởng sơ bộ, file task theo sprint
│   ├── diagrams/                    # Use case, ERD, sơ đồ hoạt động UCBus (draw.io)
│   ├── architecture/decisions/      # ADR
│   ├── backend-base-design-plan/    # Thiết kế và kế hoạch Backend Base
│   ├── coach-booking-design-plan/   # Thiết kế đặt vé xe khách, kế hoạch tuần Base
│   └── superpowers/                 # Thiết kế và kế hoạch Frontend Base
├── .github/workflows/               # backend.yml, frontend.yml
└── README.md
```

Mỗi service tổ chức package theo feature: `<feature>/api` (controller, DTO), `<feature>/domain` (entity, quy tắc nghiệp vụ), `<feature>/infra` (repository, tích hợp ngoài); `common/` chỉ chứa thành phần dùng chung trong service đó.

## 7. Bắt đầu nhanh

### Yêu cầu

- Git và Docker (PostgreSQL local và Testcontainers khi chạy test)
- Java 21. Không cần cài Maven: dùng Maven Wrapper (`.\mvnw.cmd` trên Windows, `./mvnw` trên Linux/macOS)
- Node.js 24 (theo `base-frontend/.nvmrc`; npm từ chối cài ở phiên bản khác) và npm

### 1. Khởi động PostgreSQL

```powershell
cd base-backend
Copy-Item .env.example .env      # rồi đổi mọi giá trị change-me trong .env
docker compose up -d             # chỉ chạy PostgreSQL, cổng 127.0.0.1:5433
```

Mật khẩu database chỉ được áp dụng khi volume PostgreSQL được tạo lần đầu. Muốn đổi thì chạy `docker compose down -v` (xoá dữ liệu local) rồi `docker compose up -d`.

### 2. Khởi động backend

Nạp `.env` vào **mỗi** terminal trước khi chạy service:

```powershell
Get-Content .env | Where-Object { $_ -match '^\s*[^#].*=' } | ForEach-Object { $k, $v = $_ -split '=', 2; Set-Item "env:$($k.Trim())" $v.Trim() }
```

Chạy mỗi service trong một terminal riêng, **theo thứ tự booking → transport → ride → identity → gateway** (transport mở bán chuyến mẫu qua booking ngay khi khởi động):

```powershell
.\mvnw.cmd -pl services/booking-service spring-boot:run      # terminal 1
.\mvnw.cmd -pl services/transport-service spring-boot:run    # terminal 2
.\mvnw.cmd -pl services/ride-service spring-boot:run         # terminal 3
.\mvnw.cmd -pl services/identity-service spring-boot:run     # terminal 4
.\mvnw.cmd -pl api-gateway spring-boot:run                   # terminal 5
.\mvnw.cmd -pl payment-gateway-simulator spring-boot:run     # terminal 6, cần khi thanh toán
```

Kiểm tra (trong PowerShell phải gõ `curl.exe`, vì `curl` là alias của `Invoke-WebRequest`):

```powershell
curl.exe -i http://localhost:8080/api/health/identity
curl.exe -i http://localhost:8080/api/health/transport
curl.exe -i http://localhost:8080/api/health/booking
curl.exe -i http://localhost:8080/api/health/ride
curl.exe -i http://localhost:8080/api/health/simulator
```

Kết quả mong đợi: `HTTP/1.1 200 OK`, có header `X-Request-Id` và body `{"status":"UP",...}`.

### 3. Khởi động frontend

```powershell
cd base-frontend
npm install
npm run dev       # http://localhost:5173, proxy /api tới API Gateway cổng 8080
```

### Tài khoản và dữ liệu mẫu (chỉ profile `local`)

- Tài khoản: `customer@demo.local`, `provider@demo.local` (khách hàng + nhà cung cấp), `driver@demo.local`, `admin@demo.local`, `supporter@demo.local`; mật khẩu chung `Demo@12345`.
- Danh mục: hai nhà xe, 8 điểm dừng, 3 tuyến (Hà Nội – Hải Phòng, Hà Nội – Ninh Bình – Thanh Hoá, Hải Phòng – Hà Nội), xe giường nằm 36 chỗ và limousine 9 chỗ.
- Taxi: `driver@demo.local` là tài xế đã duyệt với xe `30A-123.45` (Taxi 4 chỗ).
- Chuyến được sinh cho 14 ngày tới và mở bán tự động. Ví dụ: Bến xe Mỹ Đình → Bến xe Niệm Nghĩa có chuyến 06:00, 09:30, 14:00 và 21:00 mỗi ngày.

Biến môi trường, migration và các lưu ý khác xem tại [base-backend/README.md](base-backend/README.md) và [base-frontend/README.md](base-frontend/README.md).

### Cổng dịch vụ ở môi trường local

| Thành phần | Cổng |
|---|---|
| Frontend (Vite) | 5173 (proxy `/api` về gateway) |
| API Gateway | 8080 |
| identity / transport / booking / ride | 8081 / 8082 / 8083 / 8084 |
| payment-gateway-simulator | 8090 |
| PostgreSQL | 5433 (chỉ `127.0.0.1`, tránh trùng PostgreSQL cài sẵn ở 5432) |

## 8. Quy ước phát triển

> Chi tiết đầy đủ: [base-backend/README.md](base-backend/README.md#quy-ước-api) và [base-frontend/README.md](base-frontend/README.md#quy-ước).

| Hạng mục | Quy ước |
|---|---|
| Route API | Prefix `/api/`, đặt theo resource, không theo tên service (vd. `/api/trips/**`); chưa có API versioning |
| API nội bộ | `/internal/**`, không có route ở gateway, bắt buộc header `X-Internal-Token` |
| Xác thực | Header `Authorization: Bearer <JWT>` |
| Dữ liệu | JSON camelCase; ID là UUID dạng chuỗi; thời điểm ISO-8601 UTC (`Instant`); tiền là số nguyên VND (`{"amount": 150000, "currency": "VND"}`), không dùng `float`/`double` |
| Phân trang | Trang bắt đầu từ 0: `{content, page, size, totalElements, totalPages, first, last}` |
| Lỗi API | RFC 9457 Problem Details (`application/problem+json`) kèm `code`, `requestId` và `errors` khi lỗi validation |
| Request ID | Header `X-Request-Id`, gateway chuyển tiếp cho service và trả lại trong response |
| Migration | Flyway `V{n}__mo_ta.sql`; không sửa migration đã áp dụng, thay đổi bằng migration mới |
| Vai trò | `customer`, `provider`, `driver`, `admin`, `supporter` |
| Tài khoản mẫu | Đuôi `@demo.local`, mật khẩu `Demo@12345` (chỉ profile `local`) |
| Nhánh Git | `main` và `base`; CI chạy khi push hoặc mở Pull Request vào hai nhánh này |
| Commit | [Conventional Commits](https://www.conventionalcommits.org/): `feat(<phạm vi>):`, `fix:`, `test:`, `docs:`, `chore:` (vd. `feat(transport): add trip search`) |

### Quy ước frontend

- Hướng import `app → areas → shared`; các area không import lẫn nhau. ESLint chặn import sai hướng và đường dẫn `..`.
- Access token chỉ giữ trong bộ nhớ, **không** dùng `localStorage` hoặc `sessionStorage`.
- Mọi biến `VITE_*` đều nằm trong bundle gửi xuống trình duyệt: **không bao giờ đặt secret**.
- `RequireRole` chỉ điều hướng giao diện; mọi kiểm tra quyền thật nằm ở backend.
- Lỗi API chỉ được chuẩn hoá trong `apiFetch` và hiển thị tiếng Việt theo `ApiError.code`, không hiện chi tiết kỹ thuật.

### Definition of Done

- [ ] Code đã được review
- [ ] Có test cho logic nghiệp vụ; có test tích hợp (Testcontainers) nếu chạm database
- [ ] `.\mvnw.cmd verify` và `npm run verify` pass ở local, CI xanh
- [ ] Không có secret trong code; `.env` không được commit
- [ ] Tài liệu liên quan (README, thiết kế, ADR) đã cập nhật

## 9. Kiểm thử

| Loại | Công nghệ | Ghi chú |
|---|---|---|
| Unit và integration test backend | JUnit 5, Spring Boot Test | Thời gian lấy từ bean `java.time.Clock`, test dùng clock cố định |
| Test chạm database | Testcontainers PostgreSQL (`postgres:19-alpine`) | Không cần PostgreSQL local, cần Docker đang chạy |
| Test gateway | Upstream giả (HTTP server của JDK) | Không cần service nào đang chạy |
| Test giữa service | Booking giả (`StubBooking`) trong transport-service | Test tự đặt token nội bộ và khoá JWT |
| Frontend | Vitest, React Testing Library | Backend giả `stubAuthServer`, helper `renderRoute` |
| Kiểm tra tĩnh frontend | TypeScript strict, ESLint, Prettier | Chạy trong `npm run verify` |

```powershell
# Backend (cần Docker đang chạy)
cd base-backend
.\mvnw.cmd verify
.\mvnw.cmd -pl services/transport-service verify    # chạy riêng một module

# Frontend: typecheck + lint + format:check + test + build
cd base-frontend
npm run verify
```

Script smoke chạy kịch bản demo Sprint 1 qua gateway: duyệt nhà xe, tạo danh mục, mở bán, tìm và lọc chuyến, khoá tài khoản. Cần PostgreSQL và cả 5 tiến trình backend đang chạy (§7):

```powershell
cd base-backend
node scripts/sprint1-smoke.mjs
```

Mỗi bước in `PASS` hoặc `FAIL`; có bước lỗi thì mã thoát là 1. Mỗi lần chạy tạo một nhà xe thử (`smoke-…@demo.local`) và một điểm dừng thử rồi để lại trong database, chuyến thử được đóng bán ở bước cuối. Script chỉ chạy với `localhost`; đổi cổng bằng biến `SMOKE_BASE_URL`.

CI: `.github/workflows/backend.yml` chạy `./mvnw -B clean verify` khi `base-backend/**` thay đổi; `.github/workflows/frontend.yml` chạy `npm ci` và `npm run verify` khi `base-frontend/**` thay đổi.

## 10. Bảo mật và quyền riêng tư

- **Phân quyền ở backend**: mỗi service tự xác minh JWT và kiểm tra vai trò; nhà cung cấp chỉ thao tác trên dữ liệu của chính mình. Frontend và gateway không phải lớp bảo vệ duy nhất.
- **Phiên đăng nhập**: access token JWT RS256 sống 15 phút. Refresh token ngẫu nhiên 256 bit, sống 7 ngày, chỉ lưu SHA-256 trong database, nằm trong cookie `tp_refresh` (`HttpOnly`, `SameSite=Strict`, `Path=/api/auth`). Dùng lại refresh token đã xoay thì mọi phiên của người dùng bị thu hồi.
- **Mật khẩu**: BCrypt, 8–72 ký tự.
- **Gọi nội bộ**: API `/internal/**` không mở ở gateway và yêu cầu secret riêng theo bên gọi.
- **Không lộ thông tin nội bộ**: lỗi không bao giờ trả stack trace, SQL hay message của exception; lỗi 500 chỉ ghi chi tiết vào log.
- **Secret và cấu hình**: `.env` không được commit, mẫu nằm ở `.env.example`; khoá RS256 ngoài profile `local` phải được cấp qua biến môi trường. PostgreSQL local chỉ bind `127.0.0.1`.
- **Dữ liệu vị trí và hội thoại**: chỉ chia sẻ vị trí tài xế khi đang trực hoặc có chuyến; quy định lưu trữ và quyền truy cập dữ liệu vị trí, chat hỗ trợ và hội thoại với trợ lý AI phải được chốt trước khi phát hành.
- **Trợ lý AI**: giờ chạy, giá vé và chỗ trống chỉ lấy từ dữ liệu của hệ thống, không tự bịa; chỉ đặt chỗ khi khách bấm xác nhận.

## 11. Lộ trình

Agile-Scrum cho Solo Developer. Tuần đầu là **Backlog/Base**: chuẩn bị (Phase 0) và dựng nền. Sau đó là 8 sprint, mỗi sprint 1 tuần (5 ngày), ngày thứ 5 chỉ demo, không phát triển thêm.

| Sprint | Phase | Mục tiêu chính | Trạng thái |
|---|---|---|---|
| Backlog/Base | 0, 1 | Chốt phạm vi MVP, SRS, ERD, kiến trúc, Product Backlog; khung backend và frontend; đăng ký, đăng nhập, hồ sơ, phân quyền; tìm chuyến và xem chi tiết chuyến; nền taxi (đăng ký tài xế, hồ sơ và xe, admin duyệt, loại xe và bảng giá) | Hoàn thành |
| 1 | 2 | Đăng ký và duyệt nhà cung cấp; nhà xe quản lý tuyến, xe, sơ đồ ghế, chuyến, giá; lọc và sắp xếp chuyến | Tiếp theo |
| 2 | 3 | Sơ đồ ghế, giữ chỗ có hạn, tạo đơn, thanh toán giả lập, vé điện tử | Kế hoạch |
| 3 | 4 | Huỷ vé và hoàn tiền, nhà xe quản lý đơn, thông báo, trang vận hành và báo cáo: **hoàn chỉnh MVP** | Kế hoạch |
| 4 | 5 | Đặt vé tàu (giả lập); tra cứu và tìm đường metro | Kế hoạch |
| 5 | 6 | Taxi: ước tính cước, mời tài xế theo đợt, nhận/từ chối cuốc, theo dõi chuyến, thanh toán QR hoặc tiền mặt | Kế hoạch |
| 6 | 7 | Tìm kiếm hợp nhất, hành trình kết hợp, taxi đối tác | Kế hoạch |
| 7 | 8 | Dự đoán giá vé, trợ lý du lịch AI | Kế hoạch |
| 8 | – | Kiểm thử toàn hệ thống, đóng gói bản cuối; bù phần trễ từ các sprint trước | Kế hoạch |

Chi tiết từng task nằm trong [`docs/product/task-de-tai-transportation-platform.xlsx`](docs/product/task-de-tai-transportation-platform.xlsx).

**Thứ tự cắt giảm khi trễ tiến độ**: dùng Sprint 8 làm vùng đệm trước, rồi bỏ các task bonus, sau đó đến tích hợp taxi đối tác giả lập. **Không cắt các bảo đảm của luồng đặt vé**: không bán trùng ghế, không giữ tiền mà không có vé, phân quyền ở backend.

## 12. Rủi ro và câu hỏi còn mở

### Rủi ro chính

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| Khối lượng Sprint 5–7 (taxi, hành trình kết hợp, AI) lớn với một người làm | Cao | Sprint 8 làm vùng đệm, cắt task bonus; MVP đặt vé xe khách hoàn chỉnh từ Sprint 3 |
| Tranh chấp ghế, thanh toán đến muộn hoặc lặp | Cao | Khoá và cập nhật có điều kiện trong một database, idempotency, test đồng thời |
| Nhà cung cấp không có API công khai | Trung bình | Bộ giả lập và dữ liệu mẫu có kiểm soát |
| Dữ liệu metro nhập tay bị cũ | Trung bình | Ghi nguồn và ngày cập nhật, hiển thị là thông tin tham khảo |
| Phiên bản mới (Spring Boot 4.2, Spring Cloud 2026.0, Vite 8, React Router 8) | Trung bình | Ghim version ở `pom.xml` và `package.json`, CI chạy toàn bộ test |
| Chất lượng mô hình dự đoán giá phụ thuộc dữ liệu lịch sử | Trung bình | Dùng dữ liệu mô phỏng, so với baseline, luôn gắn nhãn "ước tính" |

### Cần chốt

1. Vị trí nhân viên nhà xe được phép huỷ chuyến (mặc định đề xuất `MANAGER`).
2. Số lần và khoảng cách thử lại hoàn tiền (mặc định đề xuất 5 lần: 1, 2, 4, 8, 16 phút).
3. Tỷ lệ hoa hồng, kỳ đối soát và cách chi trả cho nhà xe và tài xế.
4. Cổng thanh toán thật và chính sách hoàn tiền khi ra khỏi giả lập.
5. Chiến lược điều phối taxi và điều kiện để tài xế nhận cuốc.
6. Chính sách lưu trữ dữ liệu vị trí, chat hỗ trợ và hội thoại với trợ lý AI.
7. Nguồn dữ liệu bản đồ, định tuyến và giao thông công cộng.
8. Nhà cung cấp LLM, quyền gọi công cụ của trợ lý và ngân sách.
9. Môi trường triển khai và ngân sách vận hành.

## 13. Tài liệu

| Tài liệu | Đường dẫn |
|---|---|
| Định nghĩa sản phẩm (Phase 0) | [`docs/product/transportation-platform-phase-0-product-definition.md`](docs/product/transportation-platform-phase-0-product-definition.md) |
| Ý tưởng sơ bộ | [`docs/product/TransportationPlatform - Ý tưởng sơ bộ.txt`](<docs/product/TransportationPlatform - Ý tưởng sơ bộ.txt>) |
| Kế hoạch task theo sprint | [`docs/product/task-de-tai-transportation-platform.xlsx`](docs/product/task-de-tai-transportation-platform.xlsx) |
| Sơ đồ use case | [`docs/diagrams/DemoOverallDiagram.drawio.xml`](docs/diagrams/DemoOverallDiagram.drawio.xml) |
| ERD | [`docs/diagrams/TransportationPlatform-DemoERD.drawio.xml`](docs/diagrams/TransportationPlatform-DemoERD.drawio.xml) |
| Sơ đồ hoạt động đặt vé xe khách (UCBus) | [`docs/diagrams/DemoUseCaseHoatDong_DatXeKhach.drawio.xml`](docs/diagrams/DemoUseCaseHoatDong_DatXeKhach.drawio.xml) |
| Backend Base Design | [`docs/backend-base-design-plan/backend-base-design.md`](docs/backend-base-design-plan/backend-base-design.md) |
| Frontend Base Design | [`docs/superpowers/specs/2026-12-16-vite-base-project-design.md`](docs/superpowers/specs/2026-12-16-vite-base-project-design.md) |
| Thiết kế đặt vé xe khách | [`docs/coach-booking-design-plan/coach-booking-design.md`](docs/coach-booking-design-plan/coach-booking-design.md) |
| Kế hoạch tuần Base: đăng nhập, tìm chuyến | [`docs/coach-booking-design-plan/sprint-1-implementation-plan.md`](docs/coach-booking-design-plan/sprint-1-implementation-plan.md) |
| Thiết kế sơ đồ hoạt động taxi (UCTaxi01–04, D1–D15) | [`docs/taxi-booking-design-plan/taxi-booking-activity-design.md`](docs/taxi-booking-design-plan/taxi-booking-activity-design.md) |
| Sơ đồ hoạt động taxi (UCTaxi) | [`docs/diagrams/DemoUseCaseHoatDong_DatTaxi.drawio.xml`](docs/diagrams/DemoUseCaseHoatDong_DatTaxi.drawio.xml) |
| Kế hoạch taxi base | [`docs/taxi-booking-design-plan/taxi-base-implementation-plan.md`](docs/taxi-booking-design-plan/taxi-base-implementation-plan.md) |
| ADR-003: ride-service và taxi base | [`docs/architecture/decisions/ADR-003-ride-service-and-taxi-base.md`](docs/architecture/decisions/ADR-003-ride-service-and-taxi-base.md) |
| ADR-002: ranh giới transport và booking | [`docs/architecture/decisions/ADR-002-transport-and-booking-service-boundaries.md`](docs/architecture/decisions/ADR-002-transport-and-booking-service-boundaries.md) |
| README backend | [`base-backend/README.md`](base-backend/README.md) |
| README frontend | [`base-frontend/README.md`](base-frontend/README.md) |

File `.drawio.xml` mở bằng [diagrams.net](https://app.diagrams.net) hoặc extension Draw.io của VS Code.

## 14. Đóng góp

1. Tạo nhánh tính năng từ `base`.
2. Commit theo Conventional Commits.
3. Chạy `.\mvnw.cmd verify` (backend) và `npm run verify` (frontend) ở local, đáp ứng [Definition of Done](#definition-of-done).
4. Mở Pull Request và chờ CI xanh trước khi merge.

## 15. Đội ngũ

| Vị trí | Phụ trách | Thành viên |
|---|---|---|
| Solo Developer | Sản phẩm, thiết kế, backend, frontend, kiểm thử, DevOps | |

## 16. Giấy phép

Chưa xác định. Cập nhật mục này khi chốt giấy phép cho dự án.

---

*Cập nhật: 21/12/2026 · Trạng thái: xong tuần Backlog/Base, bắt đầu Sprint 1*
