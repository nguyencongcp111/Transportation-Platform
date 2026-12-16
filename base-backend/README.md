# Transportation Platform – Backend (Backend Base)

Nền tảng backend theo kiến trúc microservices, tăng dần theo nhu cầu. Hiện có hai application ở mức khung,
chưa có nghiệp vụ:

| Application | Công nghệ | Cổng | Vai trò |
| --- | --- | --- | --- |
| `api-gateway` | Spring Cloud Gateway Server WebFlux | 8080 | Điểm vào duy nhất `/api/**`, định tuyến, request ID, lỗi tại gateway |
| `identity-service` | Spring Boot + Spring Web MVC | 8081 | Service mẫu: health, PostgreSQL + Flyway, xử lý lỗi, request ID |

Thiết kế và các quyết định: [`docs/backend-base-design-plan/backend-base-design.md`](../docs/backend-base-design-plan/backend-base-design.md).

## Yêu cầu

- Java 21
- Docker (PostgreSQL local và Testcontainers khi chạy test)
- Không cần cài Maven: dùng Maven Wrapper (`.\mvnw.cmd` trên Windows, `./mvnw` trên Linux/macOS)

## Chạy local

```powershell
cd base-backend
Copy-Item .env.example .env      # rồi đổi các mật khẩu trong .env
docker compose up -d             # chỉ chạy PostgreSQL
```

Terminal 1, identity-service (mật khẩu trùng với `IDENTITY_DB_PASSWORD` trong `.env`):

```powershell
$env:IDENTITY_DB_PASSWORD = '<mật khẩu trong .env>'
.\mvnw.cmd -pl services/identity-service spring-boot:run
```

Terminal 2, api-gateway:

```powershell
.\mvnw.cmd -pl api-gateway spring-boot:run
```

Kiểm tra (trong PowerShell phải gõ `curl.exe`: `curl` là alias của `Invoke-WebRequest` và sẽ hỏi `Uri`):

```powershell
curl.exe -i http://localhost:8080/api/health/identity
```

Kết quả mong đợi: `HTTP/1.1 200 OK`, header `X-Request-Id` và body `{"status":"UP",...}`.

Frontend (`base-frontend`, `npm run dev`) gọi `/api/...` qua Vite proxy tới gateway ở cổng 8080.

Trong IntelliJ: tạo Run Configuration cho `IdentityServiceApplication` và `ApiGatewayApplication`, đặt biến
môi trường `IDENTITY_DB_PASSWORD` cho identity. Profile mặc định là `local`.

## Biến môi trường

| Biến | Dùng bởi | Mặc định | Ý nghĩa |
| --- | --- | --- | --- |
| `POSTGRES_PORT` | Docker Compose | `5433` | Cổng PostgreSQL trên máy (chỉ `127.0.0.1`, không mở ra LAN). 5433 để tránh trùng PostgreSQL cài sẵn ở 5432 |
| `POSTGRES_PASSWORD` | Docker Compose | (bắt buộc) | Mật khẩu superuser `postgres` của container |
| `IDENTITY_DB_PASSWORD` | Compose và identity-service | (bắt buộc) | Mật khẩu của `identity_user` |
| `IDENTITY_DB_URL` | identity-service | `jdbc:postgresql://localhost:5433/identity_db` | JDBC URL |
| `IDENTITY_DB_USERNAME` | identity-service | `identity_user` | Database user |
| `IDENTITY_SERVICE_URL` | api-gateway | `http://localhost:8081` | Địa chỉ identity-service |

- `.env` không được commit; mẫu ở `.env.example`. Không đưa secret thật vào repository.
- Thiếu `IDENTITY_DB_PASSWORD` thì identity dừng khi khởi động với lỗi
  `password authentication failed for user "identity_user"`.
- Mật khẩu chỉ được áp dụng khi volume PostgreSQL được tạo lần đầu. Muốn đổi thì chạy
  `docker compose down -v` (xóa dữ liệu local) rồi `docker compose up -d`.

## Database và migration

- Mỗi service có database và user riêng (`identity_db` / `identity_user`, không phải superuser). Không truy cập
  database của service khác, không tạo foreign key xuyên service: tham chiếu bằng ID.
- Schema chỉ thay đổi qua Flyway, file đặt tại `src/main/resources/db/migration/V{n}__mo_ta.sql`.
  Migration chạy tự động khi service khởi động. Không sửa migration đã áp dụng; thay đổi bằng migration mới.
- Hibernate chạy `ddl-auto: validate`: chỉ kiểm tra mapping, không tự tạo hay sửa bảng.
- Xem các migration đã áp dụng:

  ```powershell
  docker compose exec postgres psql -U identity_user -d identity_db -c "select version, description, success from flyway_schema_history"
  ```

## Test

```powershell
.\mvnw.cmd verify          # toàn bộ (cần Docker đang chạy)
.\mvnw.cmd -pl api-gateway verify
.\mvnw.cmd -pl services/identity-service verify
```

- Test chạm database dùng **Testcontainers PostgreSQL** (`postgres:19-alpine`), không cần PostgreSQL local.
- Test của gateway dùng upstream giả (HTTP server của JDK), không cần identity đang chạy.
- CI: `.github/workflows/backend.yml` chạy `./mvnw -B clean verify` khi `base-backend/**` thay đổi.

## Quy ước API

### Route (đặt theo resource, không theo tên service)

| Route tại gateway | Đích |
| --- | --- |
| `/api/auth/**` | identity-service |
| `/api/users/**` | identity-service |
| `/api/health/identity` | `/actuator/health` của identity-service (rewrite) |

- Frontend không cần biết resource thuộc service nào. Khi thêm resource mới, khai báo thêm `Path` trong
  `api-gateway/src/main/resources/application.yml`.
- Chỉ endpoint `health` của Actuator được expose. Chưa có API versioning.

### Dữ liệu

- JSON camelCase; DTO dùng Java record; không trả JPA entity ra API.
- ID là UUID, dạng chuỗi.
- Thời điểm theo ISO-8601 UTC (`2026-12-16T04:00:00Z`), kiểu `Instant`.
- Tiền là số nguyên VND (`{"amount": 150000, "currency": "VND"}`), không dùng `float`/`double`.
- Pagination (chưa có class; tạo cùng endpoint danh sách đầu tiên), page bắt đầu từ 0:

  ```json
  { "content": [], "page": 0, "size": 20, "totalElements": 0, "totalPages": 0, "first": true, "last": true }
  ```

### Lỗi: RFC 9457 Problem Details

`Content-Type: application/problem+json`, có thêm `code`, `requestId` và `errors` (chỉ khi validation):

```json
{
  "type": "about:blank",
  "title": "Validation Failed",
  "status": 422,
  "detail": "One or more fields are invalid.",
  "instance": "/api/users",
  "code": "VALIDATION_ERROR",
  "errors": [{ "field": "email", "message": "must be a well-formed email address" }],
  "requestId": "f19e1f0e-..."
}
```

| Nơi phát sinh | Status | `code` |
| --- | --- | --- |
| Service: validation (`@Valid`) | 422 | `VALIDATION_ERROR` |
| Service: JSON hỏng | 400 | `MALFORMED_REQUEST` |
| Service: không có resource | 404 | `NOT_FOUND` |
| Service: sai HTTP method | 405 | `METHOD_NOT_ALLOWED` |
| Service: lỗi nghiệp vụ `ApiException` | do nghiệp vụ chọn (vd. 409) | do nghiệp vụ chọn (vd. `EMAIL_ALREADY_EXISTS`) |
| Service: lỗi framework khác | theo Spring | tên HTTP status (vd. `UNSUPPORTED_MEDIA_TYPE`) |
| Service: lỗi không lường trước | 500 | `INTERNAL_ERROR` |
| Gateway: không có route | 404 | `ROUTE_NOT_FOUND` |
| Gateway: sai method trên endpoint của gateway | 405 | `METHOD_NOT_ALLOWED` |
| Gateway: service không kết nối được (từ chối kết nối, sai host) | 503 | `SERVICE_UNAVAILABLE` |
| Gateway: service đóng kết nối giữa chừng | 502 | `BAD_GATEWAY` |
| Gateway: service quá thời gian (10s) | 504 | `GATEWAY_TIMEOUT` |
| Gateway: lỗi không lường trước | 500 | `INTERNAL_ERROR` |

- Lỗi do service trả về đi qua gateway nguyên vẹn.
- Không bao giờ trả stack trace, SQL hay message của exception nội bộ; lỗi 500 chỉ ghi chi tiết vào log.
- Lỗi nghiệp vụ: `throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "Email is already registered.")`.

### Request ID và log

- Header `X-Request-Id`: giữ nguyên nếu hợp lệ (`[A-Za-z0-9._-]`, tối đa 64 ký tự), nếu không thì tạo UUID mới.
  Gateway chuyển tiếp ID cho service và trả lại trong response; giá trị giống `requestId` trong body lỗi.
- Log có dạng `INFO [identity-service,<requestId>] ...`.
- identity-service: mọi dòng log trong request có request ID (MDC, được xóa sau mỗi request).
- api-gateway: chỉ cam kết request ID trên dòng access log `gateway.access` (một dòng mỗi request).
  Lan truyền MDC đầy đủ trong WebFlux thuộc Future Integration.

## Cấu trúc

```
base-backend/
├── pom.xml                  # parent + aggregator: chỉ quản lý version/plugin, không có code dùng chung
├── mvnw, mvnw.cmd, .mvn/    # Maven Wrapper (Maven 3.10.3)
├── docker-compose.yml       # chỉ PostgreSQL
├── docker/postgres/init/    # tạo database + user cho từng service
├── api-gateway/
└── services/
    └── identity-service/
        └── src/main/java/com/transportation/identity/
            ├── IdentityServiceApplication.java
            ├── common/      # thành phần dùng chung trong service (web, error)
            └── <feature>/   # từ Sprint 1, ví dụ user/
                ├── api/     # controller, DTO request/response
                ├── domain/  # entity, quy tắc nghiệp vụ
                └── infra/   # repository, tích hợp bên ngoài
```

- Package theo feature. `common/` chỉ chứa thứ thật sự dùng chung trong service.
- Không tạo module `common`/`shared` giữa các service; trùng lặp nhỏ (hằng số request ID, mã lỗi) được chấp nhận.
- Không dùng Lombok, MapStruct. Version dependency chỉ khai báo ở `pom.xml` gốc.
- Validation cấu trúc bằng Jakarta Bean Validation ở API; quy tắc nghiệp vụ nằm ở `domain`.

## Checklist cho Sprint 1 (authentication)

Khi thêm Spring Security vào identity-service:

- `GlobalExceptionHandler` đang bắt mọi `Exception` thành 500. Phải để `AccessDeniedException`,
  `AuthorizationDeniedException`, `AuthenticationException` trả về **401/403** (handler riêng, hoặc ném lại để
  Spring Security xử lý), có test cho từng trường hợp.
- Viết `AuthenticationEntryPoint` và `AccessDeniedHandler` trả Problem Details (`code`, `requestId`): lỗi phát sinh
  trong security filter chain không đi qua `@RestControllerAdvice`.
- Ánh xạ `DataIntegrityViolationException` (ví dụ trùng email do hai request cùng lúc) thành **409**.
- Lỗi validation ở mức class (ví dụ xác nhận mật khẩu) cần được đưa vào `errors[]` (hiện chỉ có lỗi theo field).
- Thêm route mới vào gateway nếu dùng resource khác `/api/auth/**`, `/api/users/**`.

