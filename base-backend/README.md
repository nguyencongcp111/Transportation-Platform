# Transportation Platform – Backend

Nền tảng backend theo kiến trúc microservices, tăng dần theo nhu cầu. Hiện có sáu application:

| Application | Công nghệ | Cổng | Vai trò |
| --- | --- | --- | --- |
| `api-gateway` | Spring Cloud Gateway Server WebFlux | 8080 | Điểm vào duy nhất `/api/**`, định tuyến, request ID, lỗi tại gateway |
| `identity-service` | Spring Boot + Spring MVC + Spring Security | 8081 | Đăng ký, đăng nhập (JWT RS256), refresh token, hồ sơ, vai trò |
| `transport-service` | Spring Boot + Spring MVC | 8082 | Danh mục nhà xe, tuyến, xe, chuyến; mở bán; tìm chuyến, chi tiết, gợi ý điểm |
| `booking-service` | Spring Boot + Spring MVC | 8083 | Kho ghế theo chuyến (`TripInventory`, `TripSeat`); API nội bộ khởi tạo kho, đếm ghế trống; giữ chỗ, đơn đặt vé, thanh toán |
| `ride-service` | Spring Boot + Spring MVC + Spring Security | 8084 | Taxi: hồ sơ tài xế và xe, duyệt tài xế, sẵn sàng, loại xe chuẩn và bảng giá ([ADR-003](../docs/architecture/decisions/ADR-003-ride-service-and-taxi-base.md)) |
| `payment-gateway-simulator` | Spring Boot + Spring MVC | 8090 | Đóng vai cổng thanh toán ở local và khi demo: nhận yêu cầu, chờ chọn kết quả, gọi lại booking bằng HTTP có chữ ký. Lưu trong bộ nhớ |

Thiết kế và các quyết định:

- Nền tảng: [`docs/backend-base-design-plan/backend-base-design.md`](../docs/backend-base-design-plan/backend-base-design.md)
- Đặt vé xe khách: [`docs/coach-booking-design-plan/coach-booking-design.md`](../docs/coach-booking-design-plan/coach-booking-design.md),
  ranh giới service: [ADR-002](../docs/architecture/decisions/ADR-002-transport-and-booking-service-boundaries.md)

## Yêu cầu

- Java 21
- Docker (PostgreSQL local và Testcontainers khi chạy test)
- Không cần cài Maven: dùng Maven Wrapper (`.\mvnw.cmd` trên Windows, `./mvnw` trên Linux/macOS)

## Chạy local

```powershell
cd base-backend
Copy-Item .env.example .env      # rồi đổi mọi giá trị change-me trong .env
docker compose up -d             # chỉ chạy PostgreSQL
```

Mỗi service chạy trong một terminal riêng, **theo thứ tự booking → transport → ride → identity → gateway**
(transport mở bán chuyến mẫu qua booking ngay khi khởi động; ride-service lấy khoá công khai của identity khi
nhận request đầu tiên nên chạy trước identity cũng được). `payment-gateway-simulator` chạy lúc nào cũng được, chỉ cần khi
thanh toán. Nạp `.env` vào terminal trước khi chạy:

```powershell
Get-Content .env | Where-Object { $_ -match '^\s*[^#].*=' } | ForEach-Object { $k, $v = $_ -split '=', 2; Set-Item "env:$($k.Trim())" $v.Trim() }
```

```powershell
.\mvnw.cmd -pl services/booking-service spring-boot:run      # terminal 1
.\mvnw.cmd -pl services/transport-service spring-boot:run    # terminal 2
.\mvnw.cmd -pl services/ride-service spring-boot:run         # terminal 3
.\mvnw.cmd -pl services/identity-service spring-boot:run     # terminal 4
.\mvnw.cmd -pl api-gateway spring-boot:run                   # terminal 5
.\mvnw.cmd -pl payment-gateway-simulator spring-boot:run     # terminal 6
```

Kiểm tra (trong PowerShell phải gõ `curl.exe`: `curl` là alias của `Invoke-WebRequest` và sẽ hỏi `Uri`):

```powershell
curl.exe -i http://localhost:8080/api/health/identity
curl.exe -i http://localhost:8080/api/health/transport
curl.exe -i http://localhost:8080/api/health/booking
curl.exe -i http://localhost:8080/api/health/ride
curl.exe -i http://localhost:8080/api/health/simulator
```

Kết quả mong đợi: `HTTP/1.1 200 OK`, header `X-Request-Id` và body `{"status":"UP",...}`.

Frontend (`base-frontend`, `npm run dev`) gọi `/api/...` qua Vite proxy tới gateway ở cổng 8080.

Trong IntelliJ: tạo Run Configuration cho sáu class `*Application`, đặt biến môi trường như bảng dưới.
Profile mặc định là `local`.

### Volume PostgreSQL tạo từ trước

Script trong `docker/postgres/init/` chỉ chạy khi volume được tạo lần đầu. Volume cũ cần tạo thêm database còn
thiếu (transport, booking và ride từ tuần Base); script chạy lại được nhiều lần:

```powershell
docker compose exec postgres sh /docker-entrypoint-initdb.d/02-transport.sh
docker compose exec postgres sh /docker-entrypoint-initdb.d/03-booking.sh
docker compose exec postgres sh /docker-entrypoint-initdb.d/04-ride.sh
```

Container đọc `TRANSPORT_DB_PASSWORD` / `BOOKING_DB_PASSWORD` / `RIDE_DB_PASSWORD` từ `.env` khi khởi động: thêm
các biến vào `.env` rồi chạy `docker compose up -d` (tạo lại container, giữ volume) trước các lệnh trên.

### Dữ liệu mẫu (chỉ profile `local`)

- Tài khoản: `customer@demo.local`, `provider@demo.local` (khách hàng + nhà cung cấp), `driver@demo.local`,
  `admin@demo.local`, `supporter@demo.local`; mật khẩu chung `Demo@12345`.
- Danh mục: hai nhà xe, 8 điểm dừng, 3 tuyến (Hà Nội – Hải Phòng, Hà Nội – Ninh Bình – Thanh Hoá,
  Hải Phòng – Hà Nội), xe giường nằm 36 chỗ và limousine 9 chỗ.
- Chuyến: `DemoTripGenerator` sinh chuyến cho 14 ngày tới (10 chuyến mỗi ngày) và mở bán qua API nội bộ của
  booking; chạy khi khởi động và mỗi 10 phút. Ví dụ: Bến xe Mỹ Đình → Bến xe Niệm Nghĩa, có chuyến 06:00, 09:30,
  14:00, 21:00 mỗi ngày.
- Taxi: `driver@demo.local` có hồ sơ tài xế **đã duyệt** với xe `30A-123.45` (Taxi 4 chỗ); loại xe `TAXI_4`, `TAXI_7`
  và bảng giá mặc định có sẵn ở mọi profile (migration).
- Seed là Flyway repeatable migration (`db/seed/R__*.sql`), chỉ nằm trong `flyway.locations` của profile `local`.

## Biến môi trường

| Biến | Dùng bởi | Mặc định | Ý nghĩa |
| --- | --- | --- | --- |
| `POSTGRES_PORT` | Docker Compose | `5433` | Cổng PostgreSQL trên máy (chỉ `127.0.0.1`, không mở ra LAN). 5433 để tránh trùng PostgreSQL cài sẵn ở 5432 |
| `POSTGRES_PASSWORD` | Docker Compose | (bắt buộc) | Mật khẩu superuser `postgres` của container |
| `IDENTITY_DB_PASSWORD` | Compose và identity-service | (bắt buộc) | Mật khẩu của `identity_user` |
| `TRANSPORT_DB_PASSWORD` | Compose và transport-service | (bắt buộc) | Mật khẩu của `transport_user` |
| `BOOKING_DB_PASSWORD` | Compose và booking-service | (bắt buộc) | Mật khẩu của `booking_user` |
| `RIDE_DB_PASSWORD` | Compose và ride-service | (bắt buộc) | Mật khẩu của `ride_user` |
| `TRANSPORT_INTERNAL_TOKEN` | transport-service, booking-service | (bắt buộc) | Secret dùng chung cho header `X-Internal-Token` khi transport gọi `/internal/**` của booking. Thiếu thì booking dừng khi khởi động |
| `IDENTITY_INTERNAL_TOKEN` | identity-service, transport-service | (bắt buộc) | Secret riêng của transport khi gọi `/internal/**` của identity (cấp vai trò `provider` khi admin duyệt nhà xe). Thiếu thì identity và transport dừng khi khởi động |
| `IDENTITY_JWT_PRIVATE_KEY` | identity-service | (bắt buộc ngoài `local`) | Khoá RSA riêng, PEM PKCS#8. Profile `local`/`test` tự sinh khoá tạm nếu thiếu (log cảnh báo; token mất hiệu lực khi restart) |
| `IDENTITY_JWT_KEY_ID` | identity-service | `local-dev` | `kid` trong header JWT và JWKS |
| `IDENTITY_DB_URL`, `TRANSPORT_DB_URL`, `BOOKING_DB_URL`, `RIDE_DB_URL` | từng service | `jdbc:postgresql://localhost:5433/<service>_db` | JDBC URL |
| `IDENTITY_DB_USERNAME`, `TRANSPORT_DB_USERNAME`, `BOOKING_DB_USERNAME`, `RIDE_DB_USERNAME` | từng service | `<service>_user` | Database user |
| `IDENTITY_SERVICE_URL` | api-gateway, transport-service | `http://localhost:8081` | Địa chỉ identity-service |
| `TRANSPORT_SERVICE_URL` | api-gateway | `http://localhost:8082` | Địa chỉ transport-service |
| `BOOKING_SERVICE_URL` | api-gateway, transport-service | `http://localhost:8083` | Địa chỉ booking-service |
| `RIDE_SERVICE_URL` | api-gateway | `http://localhost:8084` | Địa chỉ ride-service |
| `IDENTITY_JWKS_URI` | ride-service, transport-service, booking-service | `http://localhost:8081/api/auth/jwks` | Nơi lấy khoá công khai để kiểm tra access token |
| `PAYMENT_SIMULATOR_SECRET` | payment-gateway-simulator, booking-service | (bắt buộc) | Secret ký kết quả thanh toán. Hai bên phải giống nhau; thiếu thì cả hai dừng khi khởi động |
| `PAYMENT_SIMULATOR_URL` | api-gateway, booking-service | `http://localhost:8090` | Địa chỉ cổng thanh toán giả lập |
| `PAYMENT_CALLBACK_URL` | booking-service | `http://localhost:8080/api/payment-callbacks/simulator` | Nơi cổng thanh toán gửi kết quả |
| `SIMULATOR_CALLBACK_PREFIX` | payment-gateway-simulator | `http://localhost:8080/api/` | Simulator chỉ gửi kết quả tới địa chỉ bắt đầu bằng chuỗi này |
| `SIMULATOR_BANK_PAGE_URL` | payment-gateway-simulator | `http://localhost:5173/bank-simulator` | Trang ngân hàng mô phỏng, nằm trong mã QR |
| `BOOKING_HOLD_DURATION` | booking-service | `10m` | Thời gian giữ chỗ tạm thời, cũng là hạn của đơn. Để demo hết hạn: đặt `2m` cùng `BOOKING_PAYMENT_DEADLINE_MARGIN=30s` |
| `BOOKING_PAYMENT_DEADLINE_MARGIN` | booking-service | `1m` | Ngừng nhận thanh toán trước khi hết giờ giữ chỗ bao lâu. Phải ngắn hơn `BOOKING_HOLD_DURATION`, nếu không booking dừng khi khởi động |

Sinh khoá RS256 cho môi trường không phải `local` (đưa nội dung file vào `IDENTITY_JWT_PRIVATE_KEY`, không commit):

```powershell
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out jwt-private.pem
```

- `.env` không được commit; mẫu ở `.env.example`. Không đưa secret thật vào repository.
- Thiếu mật khẩu database thì service dừng khi khởi động với lỗi
  `password authentication failed for user "<service>_user"`.
- Mật khẩu chỉ được áp dụng khi volume PostgreSQL được tạo lần đầu. Muốn đổi thì chạy
  `docker compose down -v` (xóa dữ liệu local) rồi `docker compose up -d`.

## Database và migration

- Mỗi service có database và user riêng (`identity_db` / `identity_user`, `transport_db` / `transport_user`,
  `booking_db` / `booking_user`, `ride_db` / `ride_user`; không phải superuser). Không truy cập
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
.\mvnw.cmd -pl services/transport-service verify
.\mvnw.cmd -pl services/booking-service verify
.\mvnw.cmd -pl services/ride-service verify
.\mvnw.cmd -pl payment-gateway-simulator verify
```

- Test chạm database dùng **Testcontainers PostgreSQL** (`postgres:19-alpine`), không cần PostgreSQL local.
- Test của gateway dùng upstream giả (HTTP server của JDK), không cần service nào đang chạy. Test của transport
  dùng booking giả (`StubBooking`). Test tự đặt token nội bộ và khoá JWT, không cần biến môi trường.
- CI: `.github/workflows/backend.yml` chạy `./mvnw -B clean verify` khi `base-backend/**` thay đổi.

## Quy ước API

### Route (đặt theo resource, không theo tên service)

| Route tại gateway | Đích |
| --- | --- |
| `/api/auth/**`, `/api/users/**` | identity-service |
| `/api/trips/**`, `/api/stops/**`, `/api/providers/**`, `/api/routes/**`, `/api/vehicles/**` | transport-service |
| `/api/trips/{tripId}/seats`, `/api/holds/**`, `/api/bookings/**`, `/api/payment-callbacks/**` | booking-service |
| `/api/drivers/**`, `/api/taxi/**` | ride-service |
| `/api/simulator/**` | payment-gateway-simulator (trang ngân hàng mô phỏng) |
| `/api/health/identity`, `/api/health/transport`, `/api/health/booking`, `/api/health/ride`, `/api/health/simulator` | `/actuator/health` của service tương ứng (rewrite) |

`/internal/**` **không** có route ở gateway (gọi qua gateway trả `404 ROUTE_NOT_FOUND`); chỉ service gọi nhau
trực tiếp, kèm header `X-Internal-Token`. `/simulator/**` của cổng giả lập cũng không có route: chỉ booking gọi trực tiếp.

### Endpoint tuần Base

| Method và path | Quyền | Mô tả |
| --- | --- | --- |
| `POST /api/auth/register` | công khai | Đăng ký (vai trò `customer`), tự đăng nhập: `201` + access token + cookie refresh |
| `POST /api/auth/login` | công khai | Đăng nhập |
| `POST /api/auth/refresh` | cookie `tp_refresh` | Cấp access token mới, xoay refresh token |
| `POST /api/auth/logout` | cookie `tp_refresh` | Thu hồi refresh token của thiết bị, `204` |
| `GET /api/auth/jwks` | công khai | Khoá công khai RS256 (JWKS) |
| `GET`, `PATCH /api/users/me` | đã đăng nhập | Xem, sửa họ tên và số điện thoại |
| `POST /api/users/me/password` | đã đăng nhập | Đổi mật khẩu; thu hồi refresh token khác, cấp token mới cho thiết bị hiện tại |
| `GET /api/users?query=&role=&status=&page=&size=` | `admin` | Tìm tài khoản theo email, họ tên, số điện thoại, vai trò, trạng thái |
| `GET /api/users/{userId}`, `GET /api/users/{userId}/audit-log` | `admin` | Chi tiết và nhật ký thao tác |
| `POST /api/users/{userId}/lock`, `POST /api/users/{userId}/unlock` | `admin` | Khoá (cần `reason`) và mở khoá; không áp dụng cho chính mình |
| `PUT`, `DELETE /api/users/{userId}/roles/{role}` | `admin` | Gán, gỡ vai trò `admin`, `supporter` |
| `GET /api/stops/suggestions?query=&originStopId=` | công khai | Gợi ý điểm dừng, không phân biệt dấu và hoa/thường; có `originStopId` thì chỉ gợi ý điểm đến đi được từ điểm đó |
| `GET /api/trips/search?originStopId=&destinationStopId=&date=&passengers=` | công khai | Tìm chuyến theo ngày giờ Việt Nam, có số ghế trống. Tuỳ chọn: `providerId` (lặp lại được), `category`, `departureFrom`, `departureTo`, `priceMin`, `priceMax`, `sort` |
| `GET /api/trips/{tripId}?originStopId=&destinationStopId=` | công khai | Chi tiết chuyến: nhà xe, xe, giá theo hạng ghế, điểm đón/trả |
| `PUT /internal/trips/{tripId}/inventory` | `X-Internal-Token` | booking: khởi tạo kho ghế (idempotent, `201`/`200`) |
| `POST /internal/inventory/availability/batch` | `X-Internal-Token` | booking: đếm ghế trống cho nhiều chuyến |

- Khi booking không phản hồi, tìm chuyến vẫn trả danh sách với `availabilityKnown: false` và không lọc theo số khách.

### Endpoint đặt vé và thanh toán

| Method và path | Quyền | Mô tả |
| --- | --- | --- |
| `POST /api/bookings` | `customer` | Tạo đơn từ lượt giữ chỗ. Header `Idempotency-Key` (UUID) bắt buộc: `201` đơn mới, `200` khi gửi lặp |
| `GET /api/bookings?group=&page=&size=` | `customer` | Đơn của chính khách theo nhóm: `UPCOMING` (sắp đi, chờ thanh toán trước), `PAST` (đã đi), `ENDED` (đã huỷ, hết hạn); `size` 1–50, mặc định 10 |
| `GET /api/bookings/{bookingId}` | `customer` | Đơn của chính khách, kèm lượt thanh toán mới nhất và lệnh hoàn (nếu có) |
| `POST /api/bookings/{bookingId}/payments` | `customer` | `{"method": "QR"}`: `201` lượt mới, `200` lượt đang chờ |
| `POST /api/payment-callbacks/simulator` | chữ ký | Cổng thanh toán báo kết quả; `X-Simulator-Signature` = HMAC-SHA256(secret, `X-Simulator-Timestamp` + `.` + body) |
| `GET /api/simulator/payments/{ref}` | công khai | Giao dịch cho trang ngân hàng mô phỏng |
| `POST /api/simulator/payments/{ref}/result` | công khai | `{"result": "SUCCEEDED"\|"FAILED"\|"EXPIRED", "delaySeconds": 0–900, "duplicateCallbacks": 0–3}` |

- Tiền về sau khi đơn hết hạn không làm đơn sống lại: booking ghi lệnh hoàn 100% (`refund`, trạng thái `PENDING`).
- Mỗi 30 giây booking gửi các lệnh hoàn đang chờ sang cổng (`POST /simulator/refunds`, `Idempotency-Key` = mã lệnh hoàn) và ghi từng lần thử vào `refund_transaction`. Cổng không phản hồi: thử lại sau 1, 2, 4, 8 phút. Hết 5 lần, hoặc cổng từ chối: `MANUAL_REVIEW`.
- Cổng giả lập lưu trong bộ nhớ: khởi động lại là quên các giao dịch cũ, nên lệnh hoàn của chúng chuyển `MANUAL_REVIEW`.
- Demo tiền về trễ: chọn kết quả kèm `delaySeconds` dài hơn thời gian còn lại của đơn.

### Endpoint taxi base ([ADR-003](../docs/architecture/decisions/ADR-003-ride-service-and-taxi-base.md))

| Method và path | Quyền | Mô tả |
| --- | --- | --- |
| `POST /api/users/me/driver-registration` | đã đăng nhập | identity: thêm vai trò `driver` (lặp lại không sao), trả phiên mới có vai trò này |
| `GET`, `PUT /api/drivers/me` | `driver` | Xem, nộp hoặc nộp lại hồ sơ và xe (`PENDING`); lần đầu `201`; hồ sơ `APPROVED` không sửa được |
| `PUT /api/drivers/me/availability` | `driver` | `{"available": true\|false}`; chỉ tài xế `APPROVED` |
| `GET /api/drivers?status=&page=&size=` | `admin` | Hồ sơ theo trạng thái, nộp sớm nhất trước |
| `GET /api/drivers/{driverId}` | `admin` | Chi tiết hồ sơ và xe |
| `POST /api/drivers/{driverId}/approve` | `admin` | `{"expectedVersion": n}`: duyệt hồ sơ và xe ở đúng phiên bản admin đã xem (chỉ hồ sơ `PENDING`) |
| `POST /api/drivers/{driverId}/reject` | `admin` | `{"reason": "...", "expectedVersion": n}` (lý do 1–500 ký tự) |
| `GET /api/taxi/vehicle-types` | đã đăng nhập | Loại xe chuẩn kèm bảng giá hiện hành |
| `GET /api/taxi/vehicle-types/{code}/fare-rules` | `admin` | Lịch sử phiên bản bảng giá |
| `POST /api/taxi/vehicle-types/{code}/fare-rules` | `admin` | Thêm phiên bản giá mới, hiệu lực ngay (`201`) |

- Biển số so sánh sau khi chuẩn hoá (viết hoa, bỏ khoảng trắng, `.` và `-`): `30a-123.45` trùng với `30A 12345`.
- Có vai trò `driver` chưa có nghĩa là được chạy: chỉ hồ sơ `APPROVED` mới bật được sẵn sàng.

### Phiên đăng nhập

- Access token JWT RS256, sống 15 phút, claim `iss`, `sub` (user ID), `iat`, `exp`, `roles` (mảng chữ thường: `customer`,
  `provider`, `driver`, `admin`, `supporter`). Frontend giữ trong bộ nhớ, gửi bằng `Authorization: Bearer`.
- Refresh token ngẫu nhiên 256 bit, sống 7 ngày, chỉ lưu SHA-256 trong database, nằm trong cookie
  `tp_refresh` (`HttpOnly; SameSite=Strict; Path=/api/auth`; `Secure` tắt chỉ ở profile `local`/`test`).
- Mỗi lần refresh cấp token mới và thu hồi token cũ. Dùng lại token đã xoay → thu hồi mọi refresh token của người
  dùng (nghi bị đánh cắp). Đăng xuất và đổi mật khẩu thu hồi refresh token.
- Mật khẩu BCrypt, 8–72 ký tự. Email so khớp sau khi bỏ khoảng trắng hai đầu và chuyển chữ thường.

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
| Service: JSON hỏng, hoặc giá trị database không lưu được (vd. ký tự NUL) | 400 | `MALFORMED_REQUEST` |
| Service: không có resource | 404 | `NOT_FOUND` |
| Service: sai HTTP method | 405 | `METHOD_NOT_ALLOWED` |
| Service: lỗi nghiệp vụ `ApiException` | do nghiệp vụ chọn (vd. 409) | do nghiệp vụ chọn (vd. `EMAIL_ALREADY_EXISTS`) |
| Service: lỗi framework khác | theo Spring | tên HTTP status (vd. `UNSUPPORTED_MEDIA_TYPE`) |
| Service: lỗi không lường trước | 500 | `INTERNAL_ERROR` |
| identity: thiếu hoặc sai access token | 401 | `UNAUTHORIZED` |
| identity: không đủ vai trò | 403 | `FORBIDDEN` |
| identity: email / số điện thoại đã dùng | 409 | `EMAIL_ALREADY_EXISTS` / `PHONE_ALREADY_EXISTS` |
| identity: sai email hoặc mật khẩu | 401 | `INVALID_CREDENTIALS` |
| identity: tài khoản bị khoá | 403 | `ACCOUNT_LOCKED` |
| identity: refresh token thiếu, hết hạn, đã thu hồi | 401 | `INVALID_REFRESH_TOKEN` |
| identity: sai mật khẩu hiện tại khi đổi mật khẩu | 422 | `INVALID_CURRENT_PASSWORD` |
| transport: không có chuyến, chuyến chưa mở bán hoặc không qua hai điểm đã chọn | 404 | `TRIP_NOT_FOUND` |
| transport: chuyến không mở bán được (sai trạng thái, thiếu dữ liệu, đã khởi hành) | 409 | `TRIP_NOT_OPENABLE` |
| transport, booking: kho ghế của chuyến đã huỷ | 409 | `TRIP_INVENTORY_CANCELLED` |
| booking: `/internal/**` thiếu hoặc sai `X-Internal-Token` | 401 | `UNAUTHORIZED` |
| booking: lượt giữ đã hết hạn, đã nhả, hoặc còn quá ít thời gian để trả tiền | 409 | `HOLD_EXPIRED` |
| booking: ghế đang nằm trong đơn chờ thanh toán (kèm `bookingId`) | 409 | `BOOKING_PENDING` |
| booking: không có đơn, hoặc đơn của người khác | 404 | `BOOKING_NOT_FOUND` |
| booking: quá hạn trả tiền | 409 | `BOOKING_EXPIRED` |
| booking: đơn đã thanh toán hoặc đã huỷ | 409 | `BOOKING_NOT_PAYABLE` |
| booking: cổng thanh toán không phản hồi (gọi lại được, vẫn là lượt cũ) | 503 | `PAYMENT_GATEWAY_UNAVAILABLE` |
| booking: kết quả thanh toán sai chữ ký hoặc quá 5 phút / không khớp giao dịch | 401 / 400 | `INVALID_CALLBACK_SIGNATURE` / `CALLBACK_MISMATCH` |
| simulator: giao dịch không có / đã có kết quả / quá hạn | 404 / 409 / 409 | `PAYMENT_NOT_FOUND` / `PAYMENT_ALREADY_DECIDED` / `PAYMENT_DEADLINE_PASSED` |
| ride: thiếu, hết hạn, sai issuer access token / không đủ vai trò | 401 / 403 | `UNAUTHORIZED` / `FORBIDDEN` |
| ride: chưa có hồ sơ tài xế | 404 | `DRIVER_PROFILE_NOT_FOUND` |
| ride: biển số đã được tài xế khác đăng ký | 409 | `PLATE_ALREADY_REGISTERED` |
| ride: hồ sơ đã duyệt (hoặc vừa được duyệt) không sửa được | 409 | `DRIVER_PROFILE_LOCKED` |
| ride: duyệt / từ chối hồ sơ không còn chờ duyệt | 409 | `DRIVER_NOT_PENDING` |
| ride: duyệt / từ chối khi tài xế đã sửa hồ sơ sau phiên bản admin xem | 409 | `DRIVER_PROFILE_CHANGED` |
| ride: bật sẵn sàng khi hồ sơ chưa duyệt | 409 | `DRIVER_NOT_APPROVED` |
| ride: mã loại xe không tồn tại (đường dẫn / khi nộp hồ sơ) | 404 / 422 | `VEHICLE_TYPE_NOT_FOUND` |
| ride: hai admin cùng thêm phiên bản bảng giá | 409 | `FARE_RULE_CONFLICT` |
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
├── payment-gateway-simulator/  # com.transportation.simulator, chỉ cho local và demo
└── services/
    ├── identity-service/    # com.transportation.identity
    ├── transport-service/   # com.transportation.transport
    ├── booking-service/     # com.transportation.booking
    └── ride-service/        # com.transportation.ride
        └── src/main/java/com/transportation/<service>/
            ├── <Service>Application.java
            ├── common/      # thành phần dùng chung trong service (web, error, time)
            └── <feature>/   # ví dụ auth/, user/, trip/, catalog/, inventory/
                ├── api/     # controller, DTO request/response
                ├── domain/  # entity, quy tắc nghiệp vụ
                └── infra/   # repository, tích hợp bên ngoài
```

- Package theo feature. `common/` chỉ chứa thứ thật sự dùng chung trong service.
- Không tạo module `common`/`shared` giữa các service; transport và booking sao chép `RequestIdFilter`,
  `ApiException`, `ErrorCodes`, `GlobalExceptionHandler` từ identity với package riêng.
- Thời gian trong code lấy từ bean `java.time.Clock` (test dùng clock cố định).
- Không dùng Lombok, MapStruct. Version dependency chỉ khai báo ở `pom.xml` gốc.
- Validation cấu trúc bằng Jakarta Bean Validation ở API; quy tắc nghiệp vụ nằm ở `domain`.
