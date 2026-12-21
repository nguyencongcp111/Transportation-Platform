# Taxi Base Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Có `ride-service` chạy được qua gateway; người dùng đăng ký làm tài xế, nộp hồ sơ và xe, admin duyệt hoặc từ chối; tài xế đã duyệt bật/tắt sẵn sàng; admin xem và đổi bảng giá của hai loại xe taxi chuẩn (task 45 và nền dữ liệu cho điều phối).

**Architecture:** Thêm service thứ năm `ride-service` (cổng 8084, `ride_db`) theo khung của transport/booking, kiểm tra JWT RS256 của identity qua JWKS. `identity-service` thêm một endpoint cấp vai trò `driver`. Frontend thêm luồng đăng ký tài xế ở trang tài khoản, khu vực Tài xế (hồ sơ, trạng thái, sẵn sàng) và khu vực Admin (duyệt tài xế, bảng giá taxi). Không có lời gọi giữa các service.

**Tech Stack:** Java 21, Spring Boot 4.2, Spring Security 7 (resource server), Spring Data JPA, Flyway, PostgreSQL 19, Testcontainers 2; React 19, TypeScript, Mantine 9, TanStack Query, React Router, Vitest.

**Spec:**
- `docs/architecture/decisions/ADR-003-ride-service-and-taxi-base.md` (Accepted) – toàn bộ
- `docs/taxi-booking-design-plan/taxi-booking-activity-design.md` – D4, D5, D9 (§7)
- `docs/architecture/decisions/ADR-002-transport-and-booking-service-boundaries.md` – §19
- `docs/backend-base-design-plan/backend-base-design.md`
- `docs/coach-booking-design-plan/sprint-1-implementation-plan.md` – S1, S2 (phiên đăng nhập, vai trò)

## Quyết định bổ sung (designer call)

| # | Quyết định |
|---|---|
| R1 | JWT ở `ride-service`: `NimbusJwtDecoder` từ `ride.security.jwt.jwk-set-uri` (`${IDENTITY_JWKS_URI:http://localhost:8081/api/auth/jwks}`), kiểm tra issuer `transportation-platform-identity` và thời hạn bằng bean `Clock`. Test thay bằng decoder từ khoá RSA sinh trong test |
| R2 | Bảng giá có số phiên bản `version` tăng dần theo loại xe, `unique(vehicle_type_id, version)`; phiên bản mới có `effective_from` = thời điểm tạo; bảng giá hiện hành = `version` lớn nhất. Hai admin cùng thêm một lúc → người sau nhận `409 FARE_RULE_CONFLICT` |
| R3 | Biển số chuẩn hoá: viết hoa, bỏ khoảng trắng, `.` và `-`; sau chuẩn hoá phải khớp `^[0-9]{2}[A-Z]{1,2}[0-9]{4,6}$`. Lưu cả bản khách nhập (đã trim) để hiển thị và bản chuẩn hoá (unique) |
| R4 | Hồ sơ tài xế: họ tên, số điện thoại (`^0\d{9,10}$`), số giấy phép lái xe (1–20 ký tự); xe: biển số, hãng và mẫu xe (1–100), màu (1–30), mã loại xe chuẩn. Một bảng `driver` một dòng mỗi người dùng; một bảng `driver_vehicle` một dòng mỗi tài xế |
| R5 | Duyệt / từ chối / nộp lại dùng cập nhật có điều kiện theo trạng thái (và `@Version`), nên thao tác đến sau nhận `409` thay vì ghi đè |
| R6 | Giá trị tiền trong bảng giá: số nguyên VND, `0 ≤ baseFare, pricePerKm, pricePerMinute ≤ 10 000 000`, `1 ≤ minimumFare ≤ 10 000 000` |

## Global Constraints

- Mã backend trong `base-backend/`, chạy Maven bằng `.\mvnw.cmd` (Windows) / `./mvnw` (CI). Frontend trong `base-frontend/`, Node 24, `npm run verify` là cổng chất lượng.
- Không thêm dependency mới. `ride-service` dùng đúng các starter identity đang dùng: `spring-boot-starter-webmvc`, `-actuator`, `-validation`, `-security`, `-oauth2-resource-server`, `-data-jpa`, `-flyway` + `flyway-database-postgresql`, `postgresql`; test: `spring-boot-starter-webmvc-test`, `-security-test`, `spring-boot-testcontainers`, `testcontainers-postgresql`, `testcontainers-junit-jupiter`. Frontend không thêm dependency.
- Version chỉ khai báo ở `base-backend/pom.xml`. Không module dùng chung; `ride-service` **sao chép** `RequestIdFilter`, `ApiException`, `ErrorCodes`, `ValidationError`, `GlobalExceptionHandler`, `ProblemDetailsSecurityHandler`, `ClockConfig`, `TestcontainersConfiguration` với package `com.transportation.ride`.
- Package theo feature: `com.transportation.ride.<feature>.{api,domain,infra}` + `common/`. Feature: `fare` (loại xe, bảng giá), `driver` (hồ sơ, xe, duyệt, sẵn sàng).
- Cổng 8084, database `ride_db` / `ride_user`, mật khẩu `RIDE_DB_PASSWORD` (bắt buộc, không mặc định trong repo). `IDENTITY_JWKS_URI` và `RIDE_SERVICE_URL` không phải secret, có mặc định localhost.
- ID UUID sinh trong ứng dụng; thời điểm `Instant`/`timestamptz` UTC; tiền `BIGINT` VND; JSON camelCase; enum trong JSON viết hoa (`PENDING`, `AVAILABLE`, `TAXI_4`); lỗi RFC 9457 Problem Details có `code`, `requestId`, `errors`; `detail` tiếng Anh, frontend hiển thị tiếng Việt theo `code`.
- Pagination: `{content, page, size, totalElements, totalPages, first, last}`, `page` từ 0, `size` mặc định 20, tối đa 100.
- Thời gian trong code lấy từ bean `java.time.Clock`; không dùng `now()` của database trong logic nghiệp vụ.
- Người dùng luôn được xác định từ `sub` của token, không bao giờ từ body hay path.
- Mỗi task kết thúc bằng commit theo đường dẫn cụ thể (không `git add -A`), message kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push khi chưa được đồng ý.
- Nếu API thư viện khác plan do phiên bản, làm theo tài liệu chính thức của phiên bản đã cài và ghi lại.

## Review Focus

1. Biển số nhập kiểu khác nhau (`"30a-123.45"` và `"30A 12345"`) của hai tài xế → coi là trùng, người sau nhận `409 PLATE_ALREADY_REGISTERED`; tài xế nộp lại hồ sơ của chính mình với cùng biển số → không bị coi là trùng. *(Task T4)*
2. Hai admin cùng xử lý một hồ sơ (cùng duyệt, hoặc một người duyệt một người từ chối) → chỉ một thao tác thành công, thao tác còn lại `409 DRIVER_NOT_PENDING`; hồ sơ đã duyệt không bị tài xế sửa đè (`409 DRIVER_PROFILE_LOCKED`). *(Task T4, T5)*
3. Người dùng vừa bấm "Đăng ký làm tài xế" → token mới đã có `driver`, vào `/driver` không bị chặn, không phải đăng nhập lại; bấm lặp → vẫn `200`, vai trò không bị nhân đôi. *(Task T3, T7)*
4. Tài xế chưa duyệt hoặc bị từ chối gọi bật sẵn sàng → `409 DRIVER_NOT_APPROVED`, trạng thái giữ `OFFLINE`; giao diện không hiện công tắc. *(Task T5, T7)*
5. Token hết hạn, sai issuer, hoặc vai trò không đủ (customer gọi API admin, admin gọi `/api/drivers/me`) → `401`/`403` Problem Details, không `500`. *(Task T1, T2)*

---

## Tổng quan

| Phần | Task | Kết quả |
|---|---|---|
| **A. Backend** | T1–T6 | `ride-service` chạy qua gateway; bảng giá; cấp vai trò tài xế; hồ sơ và xe; duyệt và sẵn sàng; dữ liệu mẫu |
| **B. Frontend** | T7–T8 | Đăng ký tài xế, khu vực Tài xế; duyệt tài xế và bảng giá ở khu vực Admin |
| **C. Hoàn tất** | T9 | README, ERD, kiểm tra end-to-end, CI |

**Phụ thuộc:** `T1 → T2 → T4 → T5 → T6`; `T3` độc lập với T1–T2; `T3, T5 → T7`; `T2, T5 → T8`; `T6, T7, T8 → T9`.

---

## Phần A – Backend

### Task T1: Khung ride-service, database, bảo mật, route gateway

**Files:**
- Modify: `base-backend/pom.xml` (`<module>services/ride-service</module>`)
- Create: `base-backend/services/ride-service/**` theo mẫu booking-service (bỏ phần `inventory` và `InternalTokenFilter`): `pom.xml`, `RideServiceApplication`, `application.yml` (port 8084, Hikari 3s, `ddl-auto: validate`, UTC, log pattern `[ride-service,<requestId>]`, chỉ expose `health`, `ride.security.jwt.jwk-set-uri`, `ride.security.jwt.issuer`), `application-local.yml` (`RIDE_DB_URL` mặc định `jdbc:postgresql://localhost:5433/ride_db`, user `RIDE_DB_USERNAME:ride_user`, password `${RIDE_DB_PASSWORD}`), `db/migration/V1__initial_schema.sql`, `common/web/RequestIdFilter`, `common/error/*`, `common/time/ClockConfig`, `common/web/SecurityConfig`, `common/web/ProblemDetailsSecurityHandler`, `common/web/JwtDecoderConfig`, `common/api/PageResponse`
- Create (test): `RideServiceApplicationTests`, `TestcontainersConfiguration`, `DatabaseIntegrationTest`, `FixedClockConfig`, `common/web/RequestIdFilterTest`, `common/error/GlobalExceptionHandlerTest` + `ErrorProbeController` (sao chép), `support/TestJwtConfig`, `support/TestTokens`, `common/web/SecurityTest` + `support/SecuredProbeController`, `src/test/resources/application-test.yml`
- Create: `base-backend/docker/postgres/init/04-ride.sh` (mẫu `03-booking.sh`, user `ride_user`, database `ride_db`, biến `RIDE_DB_PASSWORD`)
- Modify: `base-backend/docker-compose.yml` (`RIDE_DB_PASSWORD: ${RIDE_DB_PASSWORD:?Set RIDE_DB_PASSWORD in .env}`), `base-backend/.env.example`
- Modify: `base-backend/api-gateway/src/main/resources/application.yml`, `base-backend/api-gateway/src/test/java/com/transportation/gateway/RoutingTest.java`

**Interfaces:**
- Produces:
  - Gateway: route `ride-health` `Path=/api/health/ride` → `${RIDE_SERVICE_URL:http://localhost:8084}` `SetPath=/actuator/health`; route `ride` `Path=/api/drivers/**,/api/taxi/**` giữ nguyên path.
  - `SecurityConfig`: stateless, CSRF tắt, `permitAll` chỉ cho `/actuator/health/**`; mọi request khác cần token; claim `roles` → `ROLE_<UPPERCASE>` (sao chép `rolesConverter()` của identity); `@EnableMethodSecurity`; lỗi 401/403 qua `ProblemDetailsSecurityHandler` với `code` `UNAUTHORIZED` / `FORBIDDEN`.
  - `JwtDecoderConfig`: `@Bean JwtDecoder jwtDecoder(RideJwtProperties, Clock)` – `NimbusJwtDecoder.withJwkSetUri(...)` + validator issuer và `JwtTimestampValidator` dùng `Clock`.
  - Test support: `TestJwtConfig` (`@TestConfiguration`, sinh `RSAKey`, bean `@Primary JwtDecoder` từ public key với cùng validator, bean `JwtEncoder`); `TestTokens.issue(UUID userId, String... roles): String`, `TestTokens.issue(UUID, Instant expiresAt, String issuer, String... roles): String`.
  - `record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages, boolean first, boolean last) { static <T> PageResponse<T> from(Page<T>) }`.

- [ ] **Step 1: Viết test thất bại**
  - Các test sao chép (context, health UP với DB, chỉ expose health, Problem Details 422/400/404/405/500 có `requestId`). `GlobalExceptionHandlerTest` dùng `@WithMockUser` cho đường dẫn `/test/**`.
  - `SecurityTest.noTokenReturns401Problem` – `GET /test/secured` → 401, `$.code` = `UNAUTHORIZED`.
  - `SecurityTest.validTokenIsAccepted` – `TestTokens.issue(id, "driver")` → 200, body chứa `id`.
  - `SecurityTest.expiredTokenReturns401` – `expiresAt` trước `FixedClockConfig.NOW` → 401.
  - `SecurityTest.wrongIssuerReturns401` – issuer `"other"` → 401.
  - `SecurityTest.missingRoleReturns403Problem` – `GET /test/secured/admin` (`@PreAuthorize("hasRole('ADMIN')")`) với vai trò `customer` → 403, `$.code` = `FORBIDDEN`.
  - `RoutingTest.forwardsRideResourcesUnchanged` – `/api/drivers/me`, `/api/taxi/vehicle-types` tới stub ride, path giữ nguyên.
  - `RoutingTest.rewritesRideHealth` – `/api/health/ride` → stub nhận `/actuator/health`.
- [ ] **Step 2: Chạy để thấy fail** – `.\mvnw.cmd verify` → FAIL (module chưa có).
- [ ] **Step 3: Tạo module, script init, cấu hình, route gateway.**
- [ ] **Step 4: Chạy để thấy pass** – `.\mvnw.cmd verify` → `BUILD SUCCESS`, reactor 6 project. Kiểm tra tay: `docker compose up -d` (sau khi thêm `RIDE_DB_PASSWORD` vào `.env`), `docker compose exec postgres sh /docker-entrypoint-initdb.d/04-ride.sh` chạy thành công hai lần liên tiếp; chạy ride-service profile `local`; `curl.exe http://localhost:8080/api/health/ride` → `UP`; `curl.exe -i http://localhost:8080/api/drivers/me` → 401 Problem Details.
- [ ] **Step 5: Commit** – `chore(backend): add ride-service skeleton with JWT validation`

### Task T2: ride – Loại xe chuẩn và bảng giá có phiên bản

**Files:**
- Create: `.../ride/src/main/resources/db/migration/V2__vehicle_types_and_fares.sql`
- Create: `.../ride/fare/domain/{TaxiVehicleType.java, FareRule.java, FareService.java}`, `.../ride/fare/infra/{TaxiVehicleTypeRepository.java, FareRuleRepository.java}`, `.../ride/fare/api/{VehicleTypeController.java, VehicleTypeResponse.java, FareRuleResponse.java, NewFareRuleRequest.java}`, `.../ride/fare/FareErrorCodes.java`
- Test: `.../ride/fare/VehicleTypeControllerTest.java`, `.../ride/fare/FareRuleTest.java`

**Interfaces:**
- Consumes: T1 `SecurityConfig`, `TestTokens`, `PageResponse`.
- Produces:
  - Schema: `taxi_vehicle_type(id uuid pk, code varchar(20) unique, name varchar(50), seat_count int, is_active boolean)`; `fare_rule(id uuid pk, vehicle_type_id uuid fk, version int, base_fare bigint, price_per_km bigint, price_per_minute bigint, minimum_fare bigint, effective_from timestamptz, created_by uuid null, created_at timestamptz, unique(vehicle_type_id, version))`. Migration chèn `TAXI_4` "Taxi 4 chỗ" 4 chỗ và `TAXI_7` "Taxi 7 chỗ" 7 chỗ, mỗi loại `version` 1 theo ADR-003 §6 (12 000 / 11 000 / 500 / 25 000 và 15 000 / 14 000 / 600 / 30 000), `created_by` null.
  - `record VehicleTypeWithFare(TaxiVehicleType type, FareRule currentFare)` (package `fare.domain`).
  - `FareService.activeTypes(): List<VehicleTypeWithFare>` (chỉ `is_active`, theo `code`); `FareService.currentFare(String code): FareRule`; `FareService.history(String code): List<FareRule>` (version giảm dần); `FareService.addVersion(String code, NewFareRuleRequest, UUID adminId): FareRule`.
  - `GET /api/taxi/vehicle-types` – mọi người đã đăng nhập → `List<VehicleTypeResponse(String code, String name, int seatCount, FareRuleResponse currentFare)>` theo `code`.
  - `GET /api/taxi/vehicle-types/{code}/fare-rules` – `ROLE_ADMIN` → `List<FareRuleResponse(int version, long baseFare, long pricePerKm, long pricePerMinute, long minimumFare, Instant effectiveFrom, UUID createdBy)>`.
  - `POST /api/taxi/vehicle-types/{code}/fare-rules` – `ROLE_ADMIN`, body `NewFareRuleRequest(Long baseFare, Long pricePerKm, Long pricePerMinute, Long minimumFare)` (R6) → `201 FareRuleResponse` với `version` = cũ + 1, `effectiveFrom` = `clock.instant()`, `createdBy` = `sub`.
  - Mã lỗi: `VEHICLE_TYPE_NOT_FOUND` (404, mã loại không tồn tại hoặc ngừng dùng), `FARE_RULE_CONFLICT` (409, trùng `version`).

- [ ] **Step 1: Viết test thất bại**
  - `VehicleTypeControllerTest.listsTwoTypesWithDefaultFares` – token `customer` → 2 phần tử, `$[0].code` = `TAXI_4`, `$[0].currentFare.minimumFare` = 25000, `$[1].currentFare.pricePerKm` = 14000.
  - `VehicleTypeControllerTest.anonymousGets401`.
  - `VehicleTypeControllerTest.adminAddsVersionThatBecomesCurrent` – POST cho `TAXI_4` → 201, `$.version` = 2, `$.createdBy` = id admin, `$.effectiveFrom` = `FixedClockConfig.NOW`; GET danh sách → `currentFare.version` = 2; lịch sử → `[2, 1]`.
  - `VehicleTypeControllerTest.nonAdminCannotChangeFares` – token `driver` POST → 403 `FORBIDDEN`; GET lịch sử → 403.
  - `VehicleTypeControllerTest.validatesFareValues` – `minimumFare` = 0, `pricePerKm` = -1, `baseFare` = 10000001 → 422, `$.errors[*].field` chứa ba trường đó.
  - `VehicleTypeControllerTest.unknownTypeReturns404` – `TAXI_9` → 404 `VEHICLE_TYPE_NOT_FOUND`.
  - `FareRuleTest.concurrentVersionsDoNotOverwrite` – hai luồng cùng `addVersion("TAXI_4", …)` → một thành công `version` 2, một `ApiException` `FARE_RULE_CONFLICT`; bảng có đúng 2 dòng cho `TAXI_4`.
- [ ] **Step 2: Chạy để thấy fail.**
- [ ] **Step 3: Implement.** `addVersion` đọc `max(version)` rồi chèn `max + 1` trong một transaction; vi phạm unique → `FARE_RULE_CONFLICT`.
- [ ] **Step 4: Chạy để thấy pass** – `.\mvnw.cmd -pl services/ride-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** – `feat(ride): add standard taxi vehicle types and versioned fares`

### Task T3: identity – Đăng ký làm tài xế

**Files:**
- Modify: `.../identity/user/domain/User.java` (`grantRole`), `.../identity/auth/domain/AuthService.java` (`registerAsDriver`), `.../identity/user/api/MeController.java`
- Test: `.../identity/user/DriverRegistrationTest.java`

**Interfaces:**
- Consumes: `AuthService.signIn(User)`, `AuthController.respond(Session, HttpServletResponse)`, `UserService.current(UUID)` (Sprint 1).
- Produces:
  - `User.grantRole(Role role, Instant now): boolean` – thêm nếu chưa có, trả `true` khi có thay đổi.
  - `AuthService.registerAsDriver(UUID userId): Session` – `@Transactional`; user không còn → 401 `UNAUTHORIZED` (như `UserService.current`); user `LOCKED` → 403 `ACCOUNT_LOCKED` (như đăng nhập); thêm `Role.DRIVER`; trả phiên mới qua `signIn`.
  - `POST /api/users/me/driver-registration` (đã đăng nhập) → `200 AuthResponse` + cookie `tp_refresh` mới; `$.user.roles` chứa `driver`.

- [ ] **Step 1: Viết test thất bại**
  - `DriverRegistrationTest.customerBecomesDriver` – đăng ký tài khoản mới, gọi endpoint bằng access token → 200, `$.user.roles` chứa `customer` và `driver`, có header `Set-Cookie` `tp_refresh`; decode `$.accessToken` → claim `roles` chứa `driver`.
  - `DriverRegistrationTest.repeatedRegistrationIsIdempotent` – gọi hai lần → cả hai 200; bảng `user_roles` có đúng một dòng `DRIVER` cho user.
  - `DriverRegistrationTest.anonymousGets401`.
  - `DriverRegistrationTest.refreshAfterRegistrationKeepsDriverRole` – refresh bằng cookie mới → 200, `$.user.roles` chứa `driver`.
  - `DriverRegistrationTest.lockedUserGets403` – khoá user (qua repository) rồi gọi bằng access token còn hạn → 403, `$.code` = `ACCOUNT_LOCKED`, không thêm vai trò.
- [ ] **Step 2: Chạy để thấy fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy để thấy pass** – `.\mvnw.cmd -pl services/identity-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** – `feat(identity): let a signed-in user register as a driver`

### Task T4: ride – Hồ sơ tài xế và xe

**Files:**
- Create: `.../ride/src/main/resources/db/migration/V3__drivers.sql`
- Create: `.../ride/driver/domain/{Driver.java, DriverVehicle.java, DriverStatus.java, DriverAvailability.java, PlateNumbers.java, DriverProfileService.java}`, `.../ride/driver/infra/{DriverRepository.java, DriverVehicleRepository.java}`, `.../ride/driver/api/{DriverMeController.java, SubmitDriverProfileRequest.java, VehicleRequest.java, DriverProfileResponse.java, VehicleResponse.java}`, `.../ride/driver/DriverErrorCodes.java`
- Test: `.../ride/driver/PlateNumbersTest.java`, `.../ride/driver/DriverProfileTest.java`

**Interfaces:**
- Consumes: T1 security/test support; T2 `TaxiVehicleTypeRepository`.
- Produces:
  - Schema: `driver(id uuid pk, user_id uuid unique, provider_id uuid null, full_name varchar(100), phone varchar(11), license_number varchar(20), status varchar(20) check in (PENDING, APPROVED, REJECTED), rejection_reason varchar(500) null, availability varchar(20) check in (OFFLINE, AVAILABLE, ON_RIDE), submitted_at, reviewed_at null, reviewed_by uuid null, availability_changed_at null, created_at, updated_at, version bigint)`; `driver_vehicle(id uuid pk, driver_id uuid unique fk, plate_display varchar(20), plate_normalized varchar(15) unique, make_model varchar(100), color varchar(30), vehicle_type_id uuid fk, status varchar(20) check in (PENDING, APPROVED, REJECTED), created_at, updated_at)`.
  - `PlateNumbers.normalize(String raw): String` (R3; không hợp lệ → `IllegalArgumentException`).
  - `SubmitDriverProfileRequest(@NotBlank @Size(max=100) String fullName, @NotBlank @Pattern(regexp="^0\\d{9,10}$") String phone, @NotBlank @Size(max=20) String licenseNumber, @NotNull @Valid VehicleRequest vehicle)`; `VehicleRequest(@NotBlank @Size(max=20) String plateNumber, @NotBlank @Size(max=100) String makeModel, @NotBlank @Size(max=30) String color, @NotBlank String vehicleTypeCode)`. Biển số sai dạng → 422 `VALIDATION_ERROR` với `field` = `vehicle.plateNumber`.
  - `DriverProfileResponse(UUID driverId, String fullName, String phone, String licenseNumber, DriverStatus status, String rejectionReason, DriverAvailability availability, Instant submittedAt, Instant reviewedAt, VehicleResponse vehicle)`; `VehicleResponse(String plateNumber, String makeModel, String color, String vehicleTypeCode, String vehicleTypeName)` (`plateNumber` = bản hiển thị).
  - `DriverProfileService.mine(UUID userId): Driver`; `DriverProfileService.submit(UUID userId, SubmitDriverProfileRequest): Driver` – chưa có → tạo `PENDING` + `OFFLINE`; `PENDING`/`REJECTED` → cập nhật, về `PENDING`, xoá `rejectionReason`, `submittedAt` mới; `APPROVED` → `DRIVER_PROFILE_LOCKED`. Xe cùng trạng thái với hồ sơ.
  - `GET /api/drivers/me`, `PUT /api/drivers/me` – chỉ `ROLE_DRIVER`; trả `DriverProfileResponse` (PUT lần đầu `201`, các lần sau `200`).
  - Mã lỗi: `DRIVER_PROFILE_NOT_FOUND` (404), `PLATE_ALREADY_REGISTERED` (409), `DRIVER_PROFILE_LOCKED` (409), `VEHICLE_TYPE_NOT_FOUND` (422, `field` `vehicle.vehicleTypeCode`).

- [ ] **Step 1: Viết test thất bại**
  - `PlateNumbersTest` (tham số): `"30a-123.45"` → `30A12345`; `" 51F 678.90 "` → `51F67890`; `"30LD-12345"` → `30LD12345`; `"ABC"`, `"3A12345"`, `""` → `IllegalArgumentException`.
  - `DriverProfileTest.noProfileReturns404` – `$.code` = `DRIVER_PROFILE_NOT_FOUND`.
  - `DriverProfileTest.firstSubmissionCreatesPendingOfflineProfile` – 201, `$.status` = `PENDING`, `$.availability` = `OFFLINE`, `$.vehicle.vehicleTypeName` = `Taxi 4 chỗ`, `$.submittedAt` = `FixedClockConfig.NOW`; GET sau đó trả cùng dữ liệu.
  - `DriverProfileTest.customerWithoutDriverRoleGets403` – token chỉ `customer` → 403.
  - `DriverProfileTest.samePlateWrittenDifferentlyIsRejectedForAnotherDriver` – tài xế A nộp `"30a-123.45"`, tài xế B nộp `"30A 12345"` → 409 `PLATE_ALREADY_REGISTERED`.
  - `DriverProfileTest.resubmittingOwnPlateIsAllowed` – A nộp lại với `"30A12345"` → 200.
  - `DriverProfileTest.resubmissionAfterRejectionClearsReasonAndReturnsToPending` – đặt hồ sơ `REJECTED` có lý do (qua repository), nộp lại → `PENDING`, `rejectionReason` null.
  - `DriverProfileTest.approvedProfileIsLocked` – hồ sơ `APPROVED`, PUT → 409 `DRIVER_PROFILE_LOCKED`.
  - `DriverProfileTest.invalidInputReturns422` – phone `"123"`, biển số `"ABC"`, `vehicleTypeCode` `"TAXI_9"` → 422 với các `field` `phone`, `vehicle.plateNumber`; mã loại sai → 422 `VEHICLE_TYPE_NOT_FOUND`.
- [ ] **Step 2: Chạy để thấy fail.**
- [ ] **Step 3: Implement.** Vi phạm unique `plate_normalized` khi chèn đồng thời → `PLATE_ALREADY_REGISTERED`.
- [ ] **Step 4: Chạy để thấy pass** – `.\mvnw.cmd -pl services/ride-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** – `feat(ride): let drivers submit their profile and vehicle`

### Task T5: ride – Admin duyệt hồ sơ, tài xế bật/tắt sẵn sàng

**Files:**
- Create: `.../ride/driver/domain/DriverReviewService.java`, `.../ride/driver/domain/AvailabilityService.java`, `.../ride/driver/api/{DriverAdminController.java, AdminDriverSummary.java, RejectDriverRequest.java, AvailabilityRequest.java}`
- Modify: `.../ride/driver/api/DriverMeController.java`, `.../ride/driver/infra/DriverRepository.java`, `.../ride/driver/DriverErrorCodes.java`
- Test: `.../ride/driver/DriverReviewTest.java`, `.../ride/driver/AvailabilityTest.java`

**Interfaces:**
- Consumes: T4 `Driver`, `DriverProfileResponse`, `DriverProfileService`.
- Produces:
  - `GET /api/drivers?status=PENDING|APPROVED|REJECTED&page&size` – `ROLE_ADMIN`; không có `status` = mọi trạng thái → `PageResponse<AdminDriverSummary(UUID driverId, String fullName, String phone, DriverStatus status, String plateNumber, String vehicleTypeCode, Instant submittedAt)>`, sắp `submittedAt` tăng dần.
  - `GET /api/drivers/{driverId}` – `ROLE_ADMIN` → `DriverProfileResponse` hoặc 404 `DRIVER_PROFILE_NOT_FOUND`.
  - `POST /api/drivers/{driverId}/approve` – `ROLE_ADMIN` → `200 DriverProfileResponse` (`APPROVED`, xe `APPROVED`, `reviewedAt`, `reviewedBy`).
  - `POST /api/drivers/{driverId}/reject` – `ROLE_ADMIN`, body `RejectDriverRequest(@NotBlank @Size(max=500) String reason)` → `200 DriverProfileResponse` (`REJECTED`, xe `REJECTED`, `rejectionReason`).
  - Duyệt/từ chối hồ sơ không ở `PENDING` → 409 `DRIVER_NOT_PENDING`.
  - `PUT /api/drivers/me/availability` – `ROLE_DRIVER`, body `AvailabilityRequest(@NotNull Boolean available)` → `200 DriverProfileResponse`; `true` → `AVAILABLE`, `false` → `OFFLINE`, ghi `availabilityChangedAt`; hồ sơ không `APPROVED` → 409 `DRIVER_NOT_APPROVED`; đặt cùng giá trị hiện tại → 200, không đổi gì.
  - `DriverRepository.changeStatus(UUID id, DriverStatus from, DriverStatus to, String reason, Instant at, UUID by): int` (cập nhật có điều kiện, R5).

- [ ] **Step 1: Viết test thất bại**
  - `DriverReviewTest.adminListsPendingProfilesOldestFirst` – 3 hồ sơ nộp ở 3 thời điểm → `$.content[0]` là hồ sơ sớm nhất, `$.totalElements` = 3; `size=101` → 422.
  - `DriverReviewTest.approveSetsReviewerAndVehicle` – 200, `$.status` = `APPROVED`, `$.reviewedAt` = `FixedClockConfig.NOW`; DB: `reviewed_by` = id admin, `driver_vehicle.status` = `APPROVED`.
  - `DriverReviewTest.rejectRequiresReason` – body rỗng → 422 `field` `reason`; có lý do → `$.rejectionReason` đúng chuỗi đó.
  - `DriverReviewTest.reviewingTwiceReturns409` – duyệt rồi từ chối → 409 `DRIVER_NOT_PENDING`, `status` vẫn `APPROVED`.
  - `DriverReviewTest.concurrentApprovalsOnlyOneWins` – hai luồng cùng duyệt → một 200, một 409 `DRIVER_NOT_PENDING`; DB một lần `reviewed_at`.
  - `DriverReviewTest.concurrentApproveAndRejectOnlyOneWins` – một luồng duyệt, một luồng từ chối → đúng một thành công; nếu duyệt thắng thì `rejection_reason` null.
  - `DriverReviewTest.driverCannotUseAdminEndpoints` – token `driver` → 403 `FORBIDDEN`.
  - `AvailabilityTest.approvedDriverTogglesAvailability` – `true` → `AVAILABLE`; `false` → `OFFLINE`; `availabilityChangedAt` = `FixedClockConfig.NOW`.
  - `AvailabilityTest.pendingOrRejectedDriverCannotGoAvailable` – `PENDING` và `REJECTED` → 409 `DRIVER_NOT_APPROVED`, `availability` vẫn `OFFLINE`.
  - `AvailabilityTest.noProfileReturns404`.
- [ ] **Step 2: Chạy để thấy fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy để thấy pass** – `.\mvnw.cmd -pl services/ride-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** – `feat(ride): add driver review and availability`

### Task T6: ride – Dữ liệu mẫu ở profile local

**Files:**
- Create: `.../ride/src/main/resources/db/seed/R__local_demo_driver.sql`
- Modify: `.../ride/src/main/resources/application-local.yml` (`spring.flyway.locations: classpath:db/migration,classpath:db/seed`)
- Create (test): `src/test/resources/application-local-seed.yml`, `.../ride/LocalSeedTest.java`

**Interfaces:**
- Consumes: T2 schema, T4 schema; tài khoản `driver@demo.local` có id `00000000-0000-0000-0000-00000000a003` và vai trò `DRIVER` trong identity seed.
- Produces: tài xế `driver_id` `00000000-0000-0000-0000-0000000000f1`, `user_id` = `...a003`, họ tên `Tài xế Demo`, phone `0900000003`, giấy phép `GPLX-DEMO-01`, `APPROVED`, `OFFLINE`; xe `30A-123.45` (`30A12345`), `Toyota Vios`, `Trắng`, `TAXI_4`, `APPROVED`. `INSERT ... ON CONFLICT DO NOTHING` để chạy lại được.

- [ ] **Step 1: Viết test thất bại** – `LocalSeedTest.demoDriverIsApprovedWithVehicle` (profile `local-seed`): token của `...a003` vai trò `driver` gọi `GET /api/drivers/me` → `APPROVED`, `$.vehicle.plateNumber` = `30A-123.45`; bật sẵn sàng → 200. `LocalSeedTest.seedIsNotLoadedWithoutLocalProfile` – profile `test`: bảng `driver` rỗng.
- [ ] **Step 2: Chạy để thấy fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy để thấy pass** – `.\mvnw.cmd -pl services/ride-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** – `feat(ride): seed an approved demo driver for local runs`

---

## Phần B – Frontend

### Task T7: frontend – Đăng ký làm tài xế và khu vực Tài xế

**Files:**
- Modify: `base-frontend/src/shared/auth/authApi.ts` (`registerAsDriver`), `base-frontend/src/areas/customer/pages/CustomerAccountPage.tsx` (thẻ "Tài xế")
- Create: `base-frontend/src/areas/driver/onboarding/{types.ts, api.ts, driverErrors.ts, DriverProfileForm.tsx, testData.ts}`, `base-frontend/src/areas/driver/pages/DriverProfilePage.tsx`
- Modify: `base-frontend/src/areas/driver/pages/DriverHomePage.tsx`, `base-frontend/src/areas/driver/routes.tsx` (`profile`), `base-frontend/src/areas/driver/DriverLayout.tsx` (mục menu "Hồ sơ & xe")
- Test: `base-frontend/src/areas/customer/pages/CustomerAccountPage.test.tsx` (thêm), `base-frontend/src/areas/driver/pages/DriverHomePage.test.tsx`, `base-frontend/src/areas/driver/pages/DriverProfilePage.test.tsx`, `base-frontend/src/test/authServer.ts` (fake `POST /users/me/driver-registration`)

**Interfaces:**
- Consumes: T3 `POST /api/users/me/driver-registration`; T2 `GET /api/taxi/vehicle-types`; T4 `GET/PUT /api/drivers/me`; T5 `PUT /api/drivers/me/availability`; `useAuth().applySession` (Sprint 1).
- Produces:
  - `authApi.registerAsDriver(): Promise<AuthResponse>`.
  - `types.ts`: `DriverStatus = 'PENDING' | 'APPROVED' | 'REJECTED'`, `DriverAvailability = 'OFFLINE' | 'AVAILABLE' | 'ON_RIDE'`, `DriverProfile`, `VehicleType` khớp DTO T2/T4.
  - `api.ts`: `useDriverProfile()` (404 `DRIVER_PROFILE_NOT_FOUND` → `data` = `null`, không bật notification), `useVehicleTypes()`, `useSubmitDriverProfile()`, `useSetAvailability()`; mutation thành công thì cập nhật cache `['driver', 'me']`.
  - `driverErrorMessage(code)`: `PLATE_ALREADY_REGISTERED` → "Biển số này đã được đăng ký.", `DRIVER_PROFILE_LOCKED` → "Hồ sơ đã được duyệt, không sửa được.", `DRIVER_NOT_APPROVED` → "Hồ sơ chưa được duyệt.", `VEHICLE_TYPE_NOT_FOUND` → "Loại xe không hợp lệ."
  - Trang tài khoản: chưa có vai trò `driver` → nút **Đăng ký làm tài xế** → `applySession` → chuyển `/driver`; đã có → nút **Vào khu vực Tài xế**.
  - `/driver`: chưa có hồ sơ → thẻ "Bạn chưa nộp hồ sơ" + nút tới `/driver/profile`; `PENDING` → "Hồ sơ đang chờ duyệt"; `REJECTED` → lý do + nút "Sửa và nộp lại"; `APPROVED` → `Switch` "Sẵn sàng nhận cuốc" theo `availability`.
  - `/driver/profile`: form R4 (`Select` loại xe từ `useVehicleTypes`, điền sẵn họ tên và số điện thoại từ `AuthUser`); `APPROVED` → chỉ đọc; lỗi theo `code` hiện dưới ô tương ứng.

- [ ] **Step 1: Viết test thất bại**
  - `CustomerAccountPage.test`: "đăng ký làm tài xế rồi vào khu vực Tài xế" – `signedInAs: 'customer'`, bấm nút → fake trả user có `driver`, URL thành `/driver`, không hiện trang 403.
  - `DriverHomePage.test`: "chưa có hồ sơ thì mời nộp hồ sơ"; "đang chờ duyệt"; "bị từ chối hiện lý do và nút nộp lại"; "đã duyệt bật sẵn sàng gọi API với available=true"; "chưa duyệt không có công tắc sẵn sàng".
  - `DriverProfilePage.test`: "nộp hồ sơ hợp lệ gửi đúng body rồi về /driver"; "biển số trùng hiện lỗi dưới ô biển số" (fake trả 409 `PLATE_ALREADY_REGISTERED`); "số điện thoại sai không gọi API"; "hồ sơ đã duyệt chỉ đọc".
- [ ] **Step 2: Chạy để thấy fail** – `npx vitest run src/areas/driver src/areas/customer` → FAIL.
- [ ] **Step 3: Implement.** Area driver không import từ area khác; dùng alias `@/`.
- [ ] **Step 4: Chạy để thấy pass** – `npm run verify` → exit 0.
- [ ] **Step 5: Commit** – `feat(frontend): add driver registration, profile and availability`

### Task T8: frontend – Duyệt tài xế và bảng giá taxi ở khu vực Admin

**Files:**
- Create: `base-frontend/src/areas/admin/taxi/{types.ts, api.ts, adminTaxiErrors.ts, testData.ts}`, `base-frontend/src/areas/admin/pages/{DriverReviewListPage.tsx, DriverReviewDetailPage.tsx, TaxiFaresPage.tsx}`
- Modify: `base-frontend/src/areas/admin/routes.tsx` (`drivers`, `drivers/:driverId`, `taxi-fares`), `base-frontend/src/areas/admin/AdminLayout.tsx` (menu "Duyệt tài xế", "Bảng giá taxi")
- Test: `base-frontend/src/areas/admin/pages/{DriverReviewListPage.test.tsx, DriverReviewDetailPage.test.tsx, TaxiFaresPage.test.tsx}`

**Interfaces:**
- Consumes: T2 vehicle types / fare rules API; T5 admin driver API.
- Produces:
  - `/admin/drivers`: `SegmentedControl` Chờ duyệt / Đã duyệt / Bị từ chối (mặc định Chờ duyệt), bảng họ tên, số điện thoại, biển số, loại xe, thời điểm nộp (giờ Việt Nam, `formatDate`/`formatTime`), phân trang "Xem thêm"; mỗi dòng mở `/admin/drivers/:driverId`.
  - `/admin/drivers/:driverId`: thông tin hồ sơ và xe; khi `PENDING` có nút **Duyệt** và **Từ chối** (modal nhập lý do, bắt buộc, tối đa 500 ký tự); `409 DRIVER_NOT_PENDING` → "Hồ sơ đã được xử lý bởi người khác." và tải lại.
  - `/admin/taxi-fares`: mỗi loại xe một thẻ có giá hiện hành (VND, `formatVnd`) và lịch sử phiên bản; form "Thêm bảng giá mới" bốn ô số nguyên (R6); thành công thì giá hiện hành đổi; `409 FARE_RULE_CONFLICT` → "Bảng giá vừa được người khác thay đổi, vui lòng tải lại."
  - Các query của trang dùng `meta: { errorHandledByPage: true }`.

- [ ] **Step 1: Viết test thất bại**
  - `DriverReviewListPage.test`: "mặc định hiện hồ sơ chờ duyệt" (request có `status=PENDING`); "đổi sang Bị từ chối gọi lại với status=REJECTED"; "customer vào /admin/drivers bị chặn".
  - `DriverReviewDetailPage.test`: "duyệt hồ sơ gọi approve và hiện Đã duyệt"; "từ chối cần lý do, gửi đúng lý do"; "hồ sơ đã được xử lý hiện thông báo 409".
  - `TaxiFaresPage.test`: "hiện giá hiện hành của hai loại xe"; "thêm bảng giá mới gửi bốn giá trị số và cập nhật giá hiện hành"; "giá tối thiểu bằng 0 không gọi API".
- [ ] **Step 2: Chạy để thấy fail** – `npx vitest run src/areas/admin` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy để thấy pass** – `npm run verify` → exit 0.
- [ ] **Step 5: Commit** – `feat(frontend): add driver review and taxi fares for admins`

---

## Phần C – Hoàn tất

### Task T9: README, ERD, kiểm tra end-to-end, CI

**Files:**
- Modify: `base-backend/README.md` (bảng ứng dụng thêm `ride-service` 8084; biến `RIDE_DB_PASSWORD`, `RIDE_DB_URL`, `RIDE_DB_USERNAME`, `IDENTITY_JWKS_URI`, `RIDE_SERVICE_URL`; lệnh `04-ride.sh` cho volume cũ; thứ tự chạy thêm ride-service; route `/api/drivers/**`, `/api/taxi/**`, `/api/health/ride`; bảng endpoint T2–T5; mã lỗi mới), `base-frontend/README.md` (trang `/driver`, `/driver/profile`, `/admin/drivers`, `/admin/taxi-fares`), `README.md` (trạng thái taxi base), `base-backend/.env.example`
- Modify: `docs/diagrams/TransportationPlatform-DemoERD.drawio.xml` – bảng Driver theo T4 (`status`, `availability`, `rejection_reason`, `reviewed_*`; bỏ `vehicle_id`, `is_available`, `current_lat/lng`, `location_updated_at`, `rating_avg` khỏi phần base hoặc ghi chú "để sau"), thêm `DriverVehicle`, `TaxiVehicleType`, đổi `FareRule` theo T2 (`version`, `minimum_fare`, `created_by`); ghi chú: các bảng taxi thuộc `ride-service`
- Modify: `docs/taxi-booking-design-plan/taxi-booking-activity-design.md` §7.1 – đánh dấu phần ERD đã làm cho base

- [ ] **Step 1: Cập nhật README và `.env.example`.**
- [ ] **Step 2: Cập nhật ERD và §7.1.**
- [ ] **Step 3: Kiểm tra toàn bộ** – `.\mvnw.cmd clean verify` (trong `base-backend`) → `BUILD SUCCESS`, reactor 6 project; `npm run verify` (trong `base-frontend`) → exit 0.
- [ ] **Step 4: Kiểm tra end-to-end thủ công** – PostgreSQL + 5 service profile `local` + `npm run dev`:
  - Đăng ký tài khoản mới → trang tài khoản bấm "Đăng ký làm tài xế" → vào `/driver` → nộp hồ sơ và xe → thấy "Hồ sơ đang chờ duyệt".
  - Tài khoản khác nộp cùng biển số viết khác → báo "Biển số này đã được đăng ký."
  - `admin@demo.local` → `/admin/drivers` thấy hồ sơ → từ chối kèm lý do → tài xế thấy lý do, sửa và nộp lại → admin duyệt → tài xế bật "Sẵn sàng nhận cuốc".
  - Admin đổi bảng giá `TAXI_4` → giá hiện hành đổi, lịch sử có phiên bản 2.
  - `driver@demo.local` đăng nhập → đã duyệt, bật/tắt sẵn sàng được.
  - `customer@demo.local` gọi `GET /api/taxi/vehicle-types/TAXI_4/fare-rules` bằng token → 403 Problem Details.
  - Dừng mọi tiến trình đã khởi động.
- [ ] **Step 5: Commit** – `git add -- base-backend/README.md base-frontend/README.md README.md base-backend/.env.example docs/diagrams/TransportationPlatform-DemoERD.drawio.xml docs/taxi-booking-design-plan/taxi-booking-activity-design.md` · `docs: document the taxi base`
- [ ] **Step 6: Push và CI** – chỉ khi chủ dự án đồng ý: `git push origin base`, xác nhận `Frontend CI` và `Backend CI` xanh.

**Acceptance (taxi base):** task 45 đạt theo kịch bản Step 4; `clean verify` và `npm run verify` xanh; Review Focus 1–5 có test pass.

---

## Đối chiếu với tài liệu thiết kế

| Yêu cầu | Task |
|---|---|
| ADR-003 §2–4, §10–11: `ride-service`, `ride_db`, cổng 8084, route gateway | T1 |
| ADR-003 §9, ADR-002 §19: kiểm tra JWT qua JWKS, quyền `driver` / `admin` | T1, T2, T4, T5 |
| ADR-003 §6, D4, D9: loại xe chuẩn, bảng giá có phiên bản, giá mặc định | T2, T8 |
| ADR-003 §5.1: cấp vai trò `driver` khi đăng ký, phiên mới | T3, T7 |
| ADR-003 §5.2: hồ sơ và xe, biển số không trùng, sửa khi chờ duyệt hoặc bị từ chối, khoá khi đã duyệt | T4, T7 |
| ADR-003 §5.3–5.4: admin duyệt / từ chối kèm lý do, gán xe khi duyệt | T5, T8 |
| ADR-003 §7, D5: `OFFLINE` / `AVAILABLE` / `ON_RIDE`, chỉ tài xế đã duyệt bật/tắt | T4, T5, T7 |
| ADR-003 §8: `provider_id` để trống | T4 |
| ADR-003 §11: dữ liệu mẫu ở profile `local` | T6 |
| Task 45 (bảng task) | T3–T8, kiểm tra ở T9 |

Ngoài phạm vi (ADR-003 §12): vị trí, đặt xe, ước tính giá cho khách, điều phối, Ride, thanh toán, đối soát, tài xế hãng, khoá tài xế, đổi xe sau khi duyệt, hoa hồng, thông báo kết quả duyệt.
