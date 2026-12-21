# Coach Booking – Sprint 1 Implementation Plan

> **Ghi chú (21/12/2026):** kế hoạch này được làm trong tuần Backlog/Base. Từ 21/12/2026 các sprint được đánh số lại: Sprint 1 bắt đầu sau tuần Base (xem mục Lộ trình trong README gốc).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người dùng đăng ký, đăng nhập (JWT RS256 + refresh token xoay vòng), sửa hồ sơ, được chặn API và trang theo vai trò; khách tìm chuyến xe khách không cần đăng nhập, thấy số ghế trống thật từ `booking-service` và xem chi tiết chuyến (task 9–12).

**Architecture:** Phần A mở rộng `identity-service` (người dùng, vai trò, refresh token, ký JWT RS256, JWKS) và thay đăng nhập giả ở `base-frontend` bằng đăng nhập thật. Phần B thêm `transport-service` (danh mục, mở bán, tìm chuyến) và `booking-service` (`TripInventory`, `TripSeat`, API nội bộ khởi tạo kho và đếm ghế trống theo lô), cùng màn hình tìm chuyến. Hai phần độc lập: B không cần đăng nhập; mỗi phần tự chạy và test được.

**Tech Stack:** Java 21, Spring Boot 4.2, Spring Security (identity), Nimbus JOSE (qua `spring-boot-starter-oauth2-resource-server`), Spring Data JPA, Flyway, PostgreSQL 19, Testcontainers 2, `RestClient`; React 19, TypeScript, Mantine 9, TanStack Query, React Router, Vitest.

**Spec:**
- `docs/coach-booking-design-plan/coach-booking-design.md` (Coach Booking Design v1.0) – §4, §5, §6.1–6.3, §7.1, §8.1, §8.2, §11, §12, §13, §14
- `docs/architecture/decisions/ADR-002-transport-and-booking-service-boundaries.md` – §4.2, §5, §12, §16, §18, §19
- `docs/backend-base-design-plan/backend-base-design.md`
- Quyết định Sprint 1 trong hội thoại (ghi lại ở mục "Quyết định bổ sung")

## Quyết định bổ sung cho Sprint 1

| # | Quyết định | Trạng thái |
|---|---|---|
| S1 | Access token RS256 sống **15 phút**, frontend giữ **trong bộ nhớ**. Refresh token là chuỗi ngẫu nhiên 256 bit, sống **7 ngày**, identity lưu **SHA-256** của nó, **xoay vòng** mỗi lần dùng, nằm trong cookie `tp_refresh` (`HttpOnly; SameSite=Strict; Path=/api/auth`; `Secure` bật ngoài profile `local`). Đăng xuất và đổi mật khẩu thu hồi refresh token | Accepted |
| S2 | Một người dùng có **nhiều vai trò** (`user_roles`). JWT có claim `roles` (mảng chữ thường: `customer`, `provider`, `driver`, `admin`, `supporter`). Frontend `AuthUser.roles: Role[]`; `RequireRole` cho vào nếu có ít nhất một vai trò được phép; sau đăng nhập về trang chủ của vai trò ưu tiên: `admin` > `supporter` > `provider` > `driver` > `customer` | Accepted |
| S3 | Designer calls: BCrypt (`PasswordEncoder` mặc định của Spring Security); mật khẩu 8–72 ký tự; đăng ký gồm email, mật khẩu, họ tên, vai trò mặc định `customer`, tự đăng nhập sau đăng ký; số điện thoại không bắt buộc, unique khi có; khoá ký RS256 đọc từ biến môi trường, profile `local` tự sinh nếu thiếu (cảnh báo trong log); tài khoản mẫu 5 vai trò chỉ seed ở profile `local`; `GET /api/users` chỉ admin để minh hoạ chặn API theo vai trò; dùng lại refresh token đã xoay → thu hồi mọi refresh token của người dùng; đổi mật khẩu cấp refresh token mới cho thiết bị hiện tại; frontend bỏ hẳn đăng nhập giả; chuyến mẫu được sinh cho 14 ngày tới và mở bán qua API nội bộ thật | Designer call |

## Global Constraints

- Mã backend trong `base-backend/`, chạy Maven bằng `.\mvnw.cmd` (Windows) / `./mvnw` (CI). Frontend trong `base-frontend/`, Node 24, `npm run verify` là cổng chất lượng.
- Không thêm dependency ngoài: `spring-boot-starter-security`, `spring-boot-starter-security-test`, `spring-boot-starter-oauth2-resource-server` (identity); `spring-boot-starter-restclient` (transport); các starter đã có của Backend Base. Frontend **không** thêm dependency (date picker dùng `input type="date"` gốc; `@mantine/dates` vẫn Deferred).
- Version dependency chỉ khai báo ở `base-backend/pom.xml` (Boot BOM đã quản lý các starter trên). Không tạo module dùng chung; transport/booking **sao chép** `RequestIdFilter`, `ApiException`, `ErrorCodes`, `ValidationError`, `GlobalExceptionHandler`, `TestcontainersConfiguration` từ identity với package riêng.
- Package: `com.transportation.identity`, `com.transportation.transport`, `com.transportation.booking`; package theo feature (`<feature>/api`, `<feature>/domain`, `<feature>/infra`) + `common/`.
- Cổng: gateway 8080, identity 8081, transport 8082, booking 8083. Database `transport_db`/`transport_user`, `booking_db`/`booking_user`.
- ID UUID (sinh trong ứng dụng), thời điểm `Instant`/`timestamptz` UTC, tiền `BIGINT` VND, JSON camelCase, lỗi RFC 9457 Problem Details với `code`, `requestId`, `errors` (Backend Base §8). `detail` tiếng Anh; frontend hiển thị tiếng Việt theo `code`.
- Pagination contract: `{content, page, size, totalElements, totalPages, first, last}`, `page` từ 0, `size` mặc định 20, tối đa 100.
- Thời gian trong code lấy từ một bean `java.time.Clock` (test thay bằng clock cố định); không dùng `now()` của database trong logic nghiệp vụ.
- Secret chỉ từ biến môi trường, không có giá trị mặc định trong repo: `IDENTITY_JWT_PRIVATE_KEY`, `TRANSPORT_DB_PASSWORD`, `BOOKING_DB_PASSWORD`, `TRANSPORT_INTERNAL_TOKEN`. Ngoại lệ duy nhất: profile `local` của identity tự sinh khoá RS256 khi thiếu.
- `/internal/**` không có route ở gateway; gọi kèm `X-Internal-Token`, so sánh bằng `MessageDigest.isEqual`.
- Thời gian nghiệp vụ hiển thị và lọc theo múi giờ `Asia/Ho_Chi_Minh`; lưu và trao đổi UTC.
- Mỗi task kết thúc bằng commit theo đường dẫn cụ thể (không `git add -A`), message kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push khi chưa được đồng ý.
- Nếu API thư viện khác plan do phiên bản (Boot 4 tách module, Spring Security 7), làm theo tài liệu chính thức của phiên bản đã cài và ghi lại.

## Review Focus

1. Mở hai tab cùng lúc (cả hai gọi refresh khi tải trang) → người dùng **không** bị đăng xuất do phát hiện dùng lại refresh token. *(Task A7: Web Locks single-flight)*
2. Email nhập khác hoa/thường hoặc có khoảng trắng (`"  An@Mail.COM "`) → cùng một tài khoản khi đăng nhập; đăng ký trùng khác hoa/thường → `409 EMAIL_ALREADY_EXISTS`. *(Task A3)*
3. Chuyến khởi hành 23:30 và 00:10 giờ Việt Nam → nằm đúng ngày theo giờ Việt Nam khi tìm, không theo UTC. *(Task B5)*
4. `booking-service` tắt khi tìm chuyến → vẫn trả danh sách với `availabilityKnown = false`, không `500`, không lọc theo số khách. *(Task B5)*
5. Access token hết hạn giữa phiên → request tự làm mới một lần rồi gửi lại; refresh thất bại → về `/login?redirectTo=...`, không lặp vô hạn. *(Task A7)*

---

## Tổng quan

| Phần | Task | Kết quả |
|---|---|---|
| **A. Đăng nhập** | A1–A8 | Đăng ký, đăng nhập, làm mới, đăng xuất, hồ sơ, đổi mật khẩu, chặn theo vai trò; frontend dùng đăng nhập thật |
| **B. Tìm chuyến** | B1–B7 | transport/booking chạy được; kho ghế; số ghế trống theo lô; tìm chuyến, chi tiết, gợi ý; dữ liệu mẫu; màn hình tìm chuyến |
| **C. Hoàn tất** | C1 | README, kiểm tra end-to-end, CI |

**Phụ thuộc:** `A1 → A2 → A3 → A4 → A5 → A6 → A7 → A8` · `B1 → B2 → B3 → B4 → B5 → B6 → B7` · `A8, B7 → C1`. Phần A và B có thể làm xen kẽ.

**Ước lượng (Sprint 1 tuần):** Ngày 1: A1–A3 · Ngày 2: A4–A6 · Ngày 3: A7–A8 · Ngày 4: B1–B4 · Ngày 5: B5–B7, C1 (task 13 kiểm thử và task 14 demo dùng kết quả C1).

---

## Phần A – Đăng nhập và hồ sơ (task 9, 10)

### Task A1: identity – Schema người dùng, vai trò, refresh token

**Files:**
- Create: `base-backend/services/identity-service/src/main/resources/db/migration/V2__users_roles_refresh_tokens.sql`
- Create: `.../identity/user/domain/User.java`, `Role.java`, `UserStatus.java`, `.../identity/user/infra/UserRepository.java`
- Create: `.../identity/auth/domain/RefreshToken.java`, `.../identity/auth/infra/RefreshTokenRepository.java`
- Test: `.../src/test/java/com/transportation/identity/user/infra/UserRepositoryTest.java`

**Interfaces:**
- Produces:
  - Bảng `users(id uuid pk, email varchar(254) not null unique, password_hash varchar(100) not null, full_name varchar(100) not null, phone varchar(20) null unique, status varchar(20) not null check in ('ACTIVE','LOCKED'), created_at timestamptz not null, updated_at timestamptz not null)`; `email` luôn lưu dạng đã chuẩn hoá (trim + lowercase).
  - Bảng `user_roles(user_id uuid fk users on delete cascade, role varchar(20) check in ('CUSTOMER','PROVIDER','DRIVER','ADMIN','SUPPORTER'), assigned_at timestamptz, pk(user_id, role))`.
  - Bảng `refresh_tokens(id uuid pk, user_id uuid fk users, token_hash char(64) not null unique, expires_at timestamptz not null, revoked_at timestamptz null, created_at timestamptz not null)`, index `(user_id)`.
  - `enum Role { CUSTOMER, PROVIDER, DRIVER, ADMIN, SUPPORTER; String claimValue(); static Role fromClaim(String) }` – `claimValue()` là chữ thường.
  - `@Entity User` với `Set<Role> roles` (`@ElementCollection` trên `user_roles`), `static String normalizeEmail(String)`.
  - `UserRepository extends JpaRepository<User, UUID>`: `Optional<User> findByEmail(String normalizedEmail)`, `boolean existsByEmail(String)`, `boolean existsByPhoneAndIdNot(String phone, UUID id)`, `Page<User> findAll(Pageable)`.
  - `RefreshTokenRepository`: `Optional<RefreshToken> findByTokenHash(String)`, `@Modifying int revoke(UUID id, Instant at)` (`... WHERE id = :id AND revoked_at IS NULL`), `@Modifying int revokeAllForUser(UUID userId, Instant at)`.

- [ ] **Step 1: Viết test thất bại** – `UserRepositoryTest` (`@SpringBootTest`, `@ActiveProfiles("test")`, `@Import(TestcontainersConfiguration.class)`, `@Transactional`):
  - `savesUserWithRoles` – lưu user có `{CUSTOMER, PROVIDER}`, đọc lại có đúng 2 vai trò.
  - `normalizeEmailTrimsAndLowercases` – `User.normalizeEmail("  An@Mail.COM ")` = `"an@mail.com"`.
  - `duplicateEmailIsRejected` – lưu hai user cùng email → `DataIntegrityViolationException` khi `flush()`.
  - `phoneIsUniqueOnlyWhenPresent` – hai user `phone = null` lưu được; hai user cùng `"0900000001"` → `DataIntegrityViolationException`.
  - `revokeOnlyAffectsActiveToken` – `revoke(id, t)` trả `1` lần đầu, `0` lần hai.
- [ ] **Step 2: Chạy để thấy fail** – `.\mvnw.cmd -pl services/identity-service test -Dtest=UserRepositoryTest` → FAIL (thiếu class/bảng).
- [ ] **Step 3: Viết migration V2, entity, repository theo Interfaces.**
- [ ] **Step 4: Chạy để thấy pass** – cùng lệnh → PASS; `.\mvnw.cmd -pl services/identity-service verify` → `BUILD SUCCESS` (Hibernate `validate` khớp schema).
- [ ] **Step 5: Commit** – `git add -- base-backend/services/identity-service` · `feat(identity): add users, roles and refresh token schema`

### Task A2: identity – Khoá RS256, cấp access token, JWKS

**Files:**
- Modify: `base-backend/services/identity-service/pom.xml` (thêm `spring-boot-starter-security`, `spring-boot-starter-oauth2-resource-server`; test: `spring-boot-starter-security-test`)
- Create: `.../identity/auth/infra/JwtKeyConfig.java`, `.../identity/auth/domain/AccessTokenIssuer.java`, `.../identity/auth/api/JwksController.java`, `.../identity/common/web/SecurityConfig.java`
- Modify: `application.yml`, `application-local.yml`, `src/test/resources/application-test.yml`
- Test: `.../identity/auth/AccessTokenIssuerTest.java`, `.../identity/auth/JwksControllerTest.java`

**Interfaces:**
- Produces:
  - Thuộc tính: `identity.jwt.issuer = transportation-platform-identity`, `identity.jwt.access-token-ttl = 15m`, `identity.jwt.key-id = ${IDENTITY_JWT_KEY_ID:local-dev}`, `identity.jwt.private-key = ${IDENTITY_JWT_PRIVATE_KEY:}` (PEM PKCS#8 RSA 2048).
  - `JwtKeyConfig`: bean `RSAKey rsaKey()` – đọc PEM; rỗng mà profile `local` hoặc `test` active → sinh cặp khoá 2048 bit và log `WARN` "Generated ephemeral RS256 key"; rỗng ở profile khác → khởi động thất bại với thông báo nêu tên biến. Bean `JwtEncoder` (`NimbusJwtEncoder`), `JwtDecoder` (`NimbusJwtDecoder.withPublicKey(...)`, kiểm tra `iss`).
  - `AccessTokenIssuer.issue(User user) -> IssuedAccessToken(String token, Instant expiresAt)`; claims: `iss`, `sub` = `user.id`, `iat`, `exp` = `iat + 15m`, `roles` = danh sách `claimValue()` sắp xếp; header `kid`.
  - `GET /api/auth/jwks` → `{"keys":[<khoá công khai, kty RSA, kid, use sig, alg RS256>]}`, công khai.
  - `SecurityConfig`: stateless, CSRF tắt (API JSON, refresh dùng cookie `SameSite=Strict`), `permitAll` cho `/api/auth/**` và `/actuator/health`, mọi thứ khác `authenticated`; resource server JWT với converter đọc claim `roles` thành `ROLE_<UPPER>`; lỗi 401/403 trả Problem Details (`code` `UNAUTHORIZED` / `FORBIDDEN`, có `requestId`) qua `AuthenticationEntryPoint` và `AccessDeniedHandler`.

- [ ] **Step 1: Viết test thất bại**
  - `AccessTokenIssuerTest.tokenCarriesSubjectRolesAndExpiry` – clock cố định `2026-12-16T03:00:00Z`; user vai trò `{PROVIDER, CUSTOMER}`; decode bằng `JwtDecoder` → `sub` = id, `roles` = `["customer","provider"]`, `exp` = `2026-12-16T03:15:00Z`, `iss` = `transportation-platform-identity`.
  - `JwksControllerTest.jwksIsPublicAndVerifiesIssuedTokens` – `GET /api/auth/jwks` không token → 200, `$.keys[0].kty` = `RSA`, `$.keys[0].alg` = `RS256`, không có trường `d` (khoá riêng); dựng `NimbusJwtDecoder` từ JWKS đó → decode thành công token do `AccessTokenIssuer` cấp.
  - `JwksControllerTest.protectedEndpointWithoutTokenReturns401Problem` – `GET /api/users/me` không token → 401, `application/problem+json`, `$.code` = `UNAUTHORIZED`, `$.requestId` có giá trị.
- [ ] **Step 2: Chạy để thấy fail** – `.\mvnw.cmd -pl services/identity-service test -Dtest=AccessTokenIssuerTest,JwksControllerTest` → FAIL.
- [ ] **Step 3: Implement theo Interfaces.** Thêm bean `Clock` (`Clock.systemUTC()`) nếu chưa có; test dùng `@TestConfiguration` thay bằng `Clock.fixed`. Các test có sẵn gọi endpoint không công khai (`GlobalExceptionHandlerTest` với `/test/errors/**`, các case 404/405) phải gửi kèm `.with(SecurityMockMvcRequestPostProcessors.jwt())`; **không** mở `permitAll` cho `/test/**` trong code production.
- [ ] **Step 4: Chạy để thấy pass**; `.\mvnw.cmd -pl services/identity-service verify` → `BUILD SUCCESS` (các test cũ của Base vẫn pass: health công khai, Problem Details).
- [ ] **Step 5: Commit** – `feat(identity): issue RS256 access tokens and publish JWKS`

### Task A3: identity – Đăng ký và đăng nhập

**Files:**
- Create: `.../identity/auth/api/AuthController.java`, `AuthResponse.java`, `RegisterRequest.java`, `LoginRequest.java`, `UserResponse.java`, `.../identity/auth/domain/AuthService.java`, `.../identity/auth/domain/RefreshTokenService.java`, `.../identity/auth/api/RefreshCookies.java`, `.../identity/auth/AuthErrorCodes.java`
- Test: `.../identity/auth/AuthControllerTest.java`

**Interfaces:**
- Consumes: A1 repositories; A2 `AccessTokenIssuer`.
- Produces:
  - `POST /api/auth/register` body `RegisterRequest(@NotBlank @Email @Size(max=254) email, @NotBlank @Size(min=8,max=72) password, @NotBlank @Size(max=100) fullName)` → `201` `AuthResponse` + `Set-Cookie`.
  - `POST /api/auth/login` body `LoginRequest(@NotBlank email, @NotBlank password)` → `200` `AuthResponse` + `Set-Cookie`.
  - `record AuthResponse(String accessToken, String tokenType /* "Bearer" */, long expiresIn /* 900 */, UserResponse user)`; `record UserResponse(UUID id, String email, String fullName, String phone, List<String> roles)`.
  - `RefreshTokenService.issue(UUID userId) -> String rawToken` (32 byte `SecureRandom`, Base64URL không padding; lưu SHA-256 hex; `expires_at = now + 7d`).
  - `RefreshCookies.set(HttpServletResponse, String rawToken)` / `clear(HttpServletResponse)`: cookie `tp_refresh`, `HttpOnly`, `SameSite=Strict`, `Path=/api/auth`, `Max-Age=604800` (clear: `Max-Age=0`), `Secure` theo `identity.auth.refresh-cookie-secure` (`false` ở `local`/`test`, mặc định `true`).
  - `AuthErrorCodes`: `EMAIL_ALREADY_EXISTS` (409), `INVALID_CREDENTIALS` (401), `ACCOUNT_LOCKED` (403), `INVALID_REFRESH_TOKEN` (401), `PHONE_ALREADY_EXISTS` (409), `INVALID_CURRENT_PASSWORD` (422).

- [ ] **Step 1: Viết test thất bại** – `AuthControllerTest` (MockMvc, Testcontainers):
  - `registerCreatesCustomerAndSignsIn` – 201, `$.user.roles` = `["customer"]`, `$.accessToken` có giá trị, `$.expiresIn` = 900, header `Set-Cookie` chứa `tp_refresh=`, `HttpOnly`, `SameSite=Strict`, `Path=/api/auth`; DB có `password_hash` bắt đầu bằng `$2` (BCrypt), khác mật khẩu gốc.
  - `registerNormalizesEmail` – đăng ký `"  An@Mail.COM "` → `$.user.email` = `"an@mail.com"`.
  - `duplicateEmailDifferentCaseReturns409` – đã có `an@mail.com`; đăng ký `"AN@mail.com"` → 409, `$.code` = `EMAIL_ALREADY_EXISTS`.
  - `registerValidatesInput` – email sai, mật khẩu 7 ký tự, họ tên rỗng → 422 `VALIDATION_ERROR`, `$.errors[*].field` chứa `email`, `password`, `fullName`.
  - `loginWithDifferentCaseEmailSucceeds` – đăng nhập `" AN@MAIL.com"` đúng mật khẩu → 200.
  - `wrongPasswordAndUnknownEmailReturnSame401` – sai mật khẩu và email không tồn tại đều → 401 `INVALID_CREDENTIALS` với cùng `detail`.
  - `lockedAccountCannotLogin` – user `LOCKED` → 403 `ACCOUNT_LOCKED`.
- [ ] **Step 2: Chạy để thấy fail** – `-Dtest=AuthControllerTest` → FAIL.
- [ ] **Step 3: Implement.** Trùng email phát hiện bằng `existsByEmail` **và** bắt `DataIntegrityViolationException` khi hai request đăng ký cùng lúc (ánh xạ về 409). Mật khẩu so sánh bằng `PasswordEncoder.matches`; email không tồn tại vẫn chạy một lần `matches` với hash giả để thời gian phản hồi tương đương.
- [ ] **Step 4: Chạy để thấy pass**; `verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** – `feat(identity): add registration and login with refresh cookie`

### Task A4: identity – Làm mới token và đăng xuất

**Files:**
- Modify: `AuthController.java`, `RefreshTokenService.java`, `AuthService.java`
- Test: `.../identity/auth/RefreshAndLogoutTest.java`

**Interfaces:**
- Produces:
  - `POST /api/auth/refresh` (đọc cookie `tp_refresh`, không cần access token) → `200 AuthResponse` + cookie mới. Thiếu/không tồn tại/hết hạn/đã thu hồi → `401 INVALID_REFRESH_TOKEN` và xoá cookie.
  - `RefreshTokenService.rotate(String rawToken) -> Rotated(UUID userId, String newRawToken)` trong **một** transaction: tìm theo hash → `revoke(id, now)` có điều kiện; trả `0` (đã bị dùng) → `revokeAllForUser(userId)` rồi ném `ApiException(401, INVALID_REFRESH_TOKEN)`; user `LOCKED` → thu hồi và 401.
  - `POST /api/auth/logout` → `204`, thu hồi token trong cookie nếu có, luôn xoá cookie (idempotent, không cần access token).

- [ ] **Step 1: Viết test thất bại** – `RefreshAndLogoutTest`:
  - `refreshRotatesToken` – đăng nhập lấy cookie A; refresh bằng A → 200, cookie B ≠ A, access token mới hợp lệ.
  - `reusingRotatedTokenRevokesAllSessions` – refresh bằng A (được B); refresh lại bằng A → 401 `INVALID_REFRESH_TOKEN`; sau đó refresh bằng B → 401 (đã bị thu hồi theo dây chuyền).
  - `expiredRefreshTokenRejected` – clock tiến 7 ngày + 1 giây → 401, `Set-Cookie` có `Max-Age=0`.
  - `missingCookieReturns401` – không cookie → 401.
  - `logoutRevokesAndClearsCookie` – logout bằng cookie A → 204, `Max-Age=0`; refresh bằng A → 401.
  - `logoutWithoutCookieIs204` – 204.
- [ ] **Step 2: Chạy để thấy fail** – `-Dtest=RefreshAndLogoutTest` → FAIL.
- [ ] **Step 3: Implement theo Interfaces.**
- [ ] **Step 4: Chạy để thấy pass**; `verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** – `feat(identity): rotate refresh tokens and support logout`

### Task A5: identity – Hồ sơ, đổi mật khẩu, danh sách người dùng cho admin

**Files:**
- Create: `.../identity/user/api/MeController.java`, `UpdateProfileRequest.java`, `ChangePasswordRequest.java`, `.../identity/user/api/UserAdminController.java`, `.../identity/user/domain/UserService.java`, `.../identity/common/api/PageResponse.java`
- Test: `.../identity/user/MeControllerTest.java`, `.../identity/user/UserAdminControllerTest.java`

**Interfaces:**
- Consumes: A2 security; A3 `UserResponse`, `AuthResponse`, `RefreshCookies`.
- Produces:
  - `GET /api/users/me` → `UserResponse` (đọc `sub` từ JWT; user không còn → 401).
  - `PATCH /api/users/me` body `UpdateProfileRequest(@NotBlank @Size(max=100) fullName, @Pattern(regexp="^0\\d{9,10}$") phone /* null = xoá */)` → `UserResponse`; số điện thoại đã thuộc người khác → 409 `PHONE_ALREADY_EXISTS`.
  - `POST /api/users/me/password` body `ChangePasswordRequest(@NotBlank currentPassword, @NotBlank @Size(min=8,max=72) newPassword)` → `200 AuthResponse` + cookie mới; sai mật khẩu hiện tại → 422 `INVALID_CURRENT_PASSWORD`. Thu hồi mọi refresh token cũ của người dùng, cấp một refresh token mới cho thiết bị hiện tại.
  - `GET /api/users?page&size` – chỉ `ROLE_ADMIN` → `PageResponse<UserResponse>` sắp theo `createdAt` giảm dần.
  - `record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages, boolean first, boolean last) { static <T> PageResponse<T> from(Page<T>) }`.

- [ ] **Step 1: Viết test thất bại**
  - `MeControllerTest.getMeReturnsProfile` – token hợp lệ → 200, `$.email`, `$.roles`.
  - `MeControllerTest.updateProfileSetsPhoneAndName` – 200, `$.phone` = `"0900000001"`.
  - `MeControllerTest.duplicatePhoneReturns409`.
  - `MeControllerTest.invalidPhoneReturns422` – `"12345"` → 422, `$.errors[0].field` = `phone`.
  - `MeControllerTest.changePasswordRevokesOldSessions` – cookie A từ đăng nhập; đổi mật khẩu → 200 + cookie B; refresh bằng A → 401; refresh bằng B → 200; đăng nhập bằng mật khẩu cũ → 401.
  - `MeControllerTest.wrongCurrentPasswordReturns422`.
  - `UserAdminControllerTest.customerGets403Problem` – token vai trò customer → 403, `$.code` = `FORBIDDEN`.
  - `UserAdminControllerTest.adminGetsPagedUsers` – token admin → 200, có `$.content`, `$.totalElements`, `$.first` = true; `size=101` → 422 `VALIDATION_ERROR`.
- [ ] **Step 2: Chạy để thấy fail.**
- [ ] **Step 3: Implement.** Test tạo token bằng `AccessTokenIssuer` thật (không mock security).
- [ ] **Step 4: Chạy để thấy pass**; `verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** – `feat(identity): add profile, password change and admin user list`

### Task A6: identity – Tài khoản mẫu và route gateway

**Files:**
- Create: `base-backend/services/identity-service/src/main/resources/db/seed/V1000__local_demo_accounts.sql`
- Modify: `application-local.yml` (`spring.flyway.locations: classpath:db/migration,classpath:db/seed`), `application-local.yml` (`identity.auth.refresh-cookie-secure: false`)
- Modify: `base-backend/api-gateway/src/test/java/com/transportation/gateway/RoutingTest.java` (thêm case cookie), `StubUpstream.java` (cho phép đặt thêm header phản hồi, ví dụ `respondWithHeader(String name, String value)`)
- Test: `.../identity/LocalSeedTest.java`

**Interfaces:**
- Produces:
  - 5 tài khoản mẫu chỉ ở profile `local`, mật khẩu chung `Demo@12345` (giá trị kiểm thử, ghi trong README): `customer@demo.local` (`CUSTOMER`), `provider@demo.local` (`CUSTOMER`, `PROVIDER`), `driver@demo.local` (`DRIVER`), `admin@demo.local` (`ADMIN`), `supporter@demo.local` (`SUPPORTER`). Hash BCrypt sinh sẵn và ghi thẳng vào SQL; UUID cố định để transport dùng làm `ProviderStaff` mẫu (Task B6): provider = `00000000-0000-0000-0000-00000000a002`.
  - Profile `test` và mọi profile khác **không** nạp `db/seed`.

- [ ] **Step 1: Viết test thất bại**
  - `LocalSeedTest.demoAccountsCanLogIn` – `@ActiveProfiles({"test","local-seed"})` với `application-local-seed.yml` trong `src/test/resources` bật `classpath:db/seed`; đăng nhập `provider@demo.local` / `Demo@12345` → 200, `$.user.roles` = `["customer","provider"]`.
  - `LocalSeedTest.seedNotLoadedInTestProfile` – profile `test` thuần → đăng nhập `admin@demo.local` → 401.
  - `RoutingTest.forwardsCookieAndSetCookie` – stub upstream trả `Set-Cookie: tp_refresh=x; Path=/api/auth; HttpOnly`; request `POST /api/auth/refresh` kèm `Cookie: tp_refresh=y` → upstream nhận header `Cookie` = `tp_refresh=y`, response giữ `Set-Cookie` nguyên vẹn.
- [ ] **Step 2: Chạy để thấy fail** – `.\mvnw.cmd -pl services/identity-service,api-gateway test -Dtest=LocalSeedTest,RoutingTest` → FAIL.
- [ ] **Step 3: Viết seed SQL và cấu hình.** Sinh hash bằng `new BCryptPasswordEncoder().encode("Demo@12345")` một lần (ghi hash, không ghi code sinh vào repo).
- [ ] **Step 4: Chạy để thấy pass**; `.\mvnw.cmd verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** – `feat(identity): seed local demo accounts and cover cookie routing`

### Task A7: frontend – AuthProvider thật, token trong bộ nhớ, tự làm mới

**Files:**
- Create: `base-frontend/src/shared/auth/authApi.ts`, `base-frontend/src/shared/auth/tokenStore.ts`, `base-frontend/src/shared/auth/session.ts`
- Modify: `base-frontend/src/shared/auth/AuthProvider.tsx`, `authContext.ts`, `roles.ts`, `index.ts`, `base-frontend/src/shared/api/client.ts`, `base-frontend/src/app/RequireRole.tsx`, `base-frontend/src/shared/config/env.ts`, `base-frontend/src/vite-env.d.ts`, `base-frontend/.env`, `.env.production`, `.env.example`, `base-frontend/src/test/render.tsx`
- Delete: `base-frontend/src/shared/auth/mockUser.ts`, `mockUser.test.ts`
- Test: `shared/auth/session.test.ts`, `shared/auth/AuthProvider.test.tsx`, `shared/api/client.test.ts`, `app/RequireRole.test.tsx`

**Interfaces:**
- Consumes: A3–A5 API.
- Produces:
  - `roles.ts`: `type AuthUser = { id: string; email: string; fullName: string; phone: string | null; roles: Role[] }`; `primaryRole(roles: Role[]): Role` theo thứ tự S2; `hasAnyRole(user: AuthUser | null, allow: Role[]): boolean`; giữ `roleLabel`, `roleHomePath`, `isRole`.
  - `authApi.ts`: `login(email, password): Promise<AuthResponse>`, `register(input: {email; password; fullName}): Promise<AuthResponse>`, `refresh(): Promise<AuthResponse>`, `logout(): Promise<void>`, `getMe(): Promise<AuthUser>`, `updateMe(input: {fullName; phone: string | null}): Promise<AuthUser>`, `changePassword(input: {currentPassword; newPassword}): Promise<AuthResponse>`; `type AuthResponse = { accessToken: string; tokenType: 'Bearer'; expiresIn: number; user: AuthUser }`; vai trò không hợp lệ trong `user.roles` bị bỏ qua (`isRole`).
  - `tokenStore.ts`: `setAccessToken(token: string | null): void`, `getAccessToken(): string | null` (chỉ trong bộ nhớ module, không ghi storage).
  - `session.ts`: `refreshSession(): Promise<AuthResponse | null>` – single-flight trong tab (các lời gọi đồng thời dùng chung một promise) **và** tuần tự giữa các tab bằng `navigator.locks.request('tp-auth-refresh', ...)` khi trình duyệt hỗ trợ (không có thì chỉ single-flight trong tab). Trong lock gọi `refresh()`; 401 → trả `null`. Vì lock tuần tự và cookie dùng chung theo origin, tab sau luôn gửi refresh token mới nhất do tab trước vừa xoay, nên không kích hoạt phát hiện dùng lại.
  - `client.ts`: thêm `setUnauthorizedHandler(handler: () => Promise<boolean>)`; khi response 401 cho request **không** thuộc `/auth/` và chưa thử lại, gọi handler; `true` → gửi lại request một lần với token mới; `false` → ném `ApiError` 401 như cũ. Giữ nguyên quy tắc "chỉ client chuẩn hoá lỗi".
  - `AuthContextValue = { status: 'loading' | 'authenticated' | 'anonymous'; user: AuthUser | null; login(email: string, password: string): Promise<void>; register(input): Promise<void>; logout(): Promise<void>; setUser(user: AuthUser): void }`.
  - `AuthProvider`: khi mount gọi `refreshSession()` → có kết quả thì `authenticated`, không thì `anonymous`; đăng ký `setAccessTokenGetter(getAccessToken)` và `setUnauthorizedHandler` (làm mới; thất bại → xoá token, `anonymous`); `logout()` gọi API (lỗi mạng vẫn xoá phiên cục bộ).
  - `RequireRole`: `loading` → `<FullPageLoader />`; `anonymous` → `Navigate` tới `/login?redirectTo=...`; không có vai trò được phép → `ForbiddenPage`.
  - Bỏ `VITE_ENABLE_MOCK_AUTH` khỏi env, `.env*`, kiểu `ImportMetaEnv` và README.

- [ ] **Step 1: Viết test thất bại**
  - `session.test.ts › concurrentCallsShareOneRequest` – gọi `refreshSession()` 3 lần đồng thời → `fetch` tới `/api/auth/refresh` đúng 1 lần.
  - `session.test.ts › usesWebLocksWhenAvailable` – stub `navigator.locks.request` → được gọi với tên `tp-auth-refresh`.
  - `session.test.ts › returnsNullOn401`.
  - `client.test.ts › retriesOnceAfterSuccessfulRefresh` – lần 1 trả 401, handler trả `true`, lần 2 trả 200 → kết quả là body lần 2, `fetch` gọi 2 lần, lần 2 mang token mới.
  - `client.test.ts › doesNotRetryAuthEndpoints` – 401 từ `/auth/login` → ném `ApiError` kind `unauthorized`, handler không được gọi.
  - `client.test.ts › noInfiniteLoopWhenRetryAlso401` – cả hai lần 401 → ném sau đúng 2 lần gọi.
  - `AuthProvider.test.tsx › restoresSessionOnLoad` – refresh trả user → `status` từ `loading` sang `authenticated`, `user.fullName` hiển thị.
  - `AuthProvider.test.tsx › anonymousWhenRefreshFails`.
  - `AuthProvider.test.tsx › logoutClearsLocalSessionEvenIfNetworkFails`.
  - `RequireRole.test.tsx › showsLoaderWhileLoading`, `› redirectsAnonymousWithRedirectTo`, `› allowsUserWithAnyAllowedRole` (roles `['customer','provider']`, allow `['provider']` → Outlet), `› forbiddenWhenNoRoleMatches`.
- [ ] **Step 2: Chạy để thấy fail** – `npm run test -- src/shared/auth src/shared/api src/app/RequireRole.test.tsx` (trong `base-frontend`) → FAIL.
- [ ] **Step 3: Implement theo Interfaces;** cập nhật `test/render.tsx` (`renderWithProviders`, `renderRoute(path, { signedInAs })`) để tạo phiên bằng cách mock `refresh` thay cho mock auth cũ; cập nhật các test cũ dùng `user.role`/`displayName`.
- [ ] **Step 4: Chạy để thấy pass** – `npm run verify` → exit 0.
- [ ] **Step 5: Commit** – `git add -- base-frontend` · `feat(frontend): replace mock auth with real session and token refresh`

### Task A8: frontend – Đăng nhập, đăng ký, hồ sơ, chuyển khu vực

**Files:**
- Modify: `base-frontend/src/app/pages/LoginPage.tsx`, `LoginPage.test.tsx`, `base-frontend/src/app/routes.tsx`
- Create: `base-frontend/src/app/pages/RegisterPage.tsx`, `RegisterPage.test.tsx`, `base-frontend/src/shared/auth/authErrors.ts`, `base-frontend/src/shared/ui/AreaSwitcher.tsx`
- Modify: `base-frontend/src/areas/customer/pages/CustomerAccountPage.tsx` (+ test mới `CustomerAccountPage.test.tsx`), các layout `areas/*/…Layout.tsx` (nút đăng xuất gọi `logout()`, hiển thị `fullName`, gắn `AreaSwitcher`)

**Interfaces:**
- Consumes: A7 `useAuth`, `authApi`, `safeRedirect`.
- Produces:
  - Route `/login`, `/register` (công khai). Đăng nhập/đăng ký thành công → `safeRedirect(redirectTo)` nếu hợp lệ, ngược lại `roleHomePath[primaryRole(user.roles)]`.
  - `authErrorMessage(error: unknown): string` theo `ApiError.code`: `INVALID_CREDENTIALS` → "Email hoặc mật khẩu không đúng.", `ACCOUNT_LOCKED` → "Tài khoản đã bị khoá. Vui lòng liên hệ hỗ trợ.", `EMAIL_ALREADY_EXISTS` → "Email này đã được sử dụng.", `PHONE_ALREADY_EXISTS` → "Số điện thoại này đã được sử dụng.", `INVALID_CURRENT_PASSWORD` → "Mật khẩu hiện tại không đúng."; còn lại dùng `getErrorMessage`. (`ApiError` cần đọc thêm trường `code` từ Problem Details nếu chưa có – sửa trong `ApiError.ts` + test.)
  - Lỗi validation `errors[]` hiển thị đúng ô (`form.setFieldError`).
  - `CustomerAccountPage` (đã đăng nhập): thông tin, form sửa họ tên/số điện thoại, form đổi mật khẩu (mật khẩu mới + xác nhận khớp, kiểm tra ở client), nút Đăng xuất; chưa đăng nhập → nút "Đăng nhập" như hiện tại.
  - `AreaSwitcher`: menu liệt kê các khu vực theo `user.roles` (dùng `roleLabel`, `roleHomePath`); ẩn khi chỉ có một vai trò.
  - Lỗi không thuộc form vẫn đi qua thông báo tập trung (MutationCache) – không tự gọi `notifications.show` trong trang.

- [ ] **Step 1: Viết test thất bại**
  - `LoginPage.test › showsCredentialErrorFromServer` – API trả 401 `INVALID_CREDENTIALS` → hiện "Email hoặc mật khẩu không đúng.".
  - `LoginPage.test › redirectsToSafeRedirectAfterLogin` – `?redirectTo=%2Fprovider`, user có `provider` → URL `/provider`.
  - `LoginPage.test › ignoresUnsafeRedirect` – `?redirectTo=%2F%2Fevil.com` → về `/`.
  - `LoginPage.test › adminGoesToAdminHome` – roles `['customer','admin']` → `/admin`.
  - `RegisterPage.test › duplicateEmailShownOnEmailField` – 409 → lỗi dưới ô email.
  - `RegisterPage.test › passwordConfirmationMustMatch` – không gọi API khi xác nhận không khớp.
  - `CustomerAccountPage.test › updatesPhone` – PATCH thành công → hiển thị số mới.
  - `CustomerAccountPage.test › logoutReturnsToLogin`.
  - `AreaSwitcher` (trong `ui.test.tsx`) `› listsOnlyUsersAreas` – roles `['customer','provider']` → có "Khách hàng", "Nhà cung cấp", không có "Quản trị viên".
- [ ] **Step 2: Chạy để thấy fail** – `npm run test -- src/app/pages src/areas/customer src/shared/ui` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy để thấy pass** – `npm run verify` → exit 0 (gồm test ranh giới import: `shared/ui` chỉ import `shared/*`).
- [ ] **Step 5: Kiểm tra tay** – chạy identity (profile `local`), gateway, `npm run dev`: đăng ký mới; đăng nhập `provider@demo.local`; tải lại trang vẫn đăng nhập; mở tab thứ hai cùng lúc, cả hai vẫn đăng nhập; vào `/admin` bằng customer → 403; đổi mật khẩu; đăng xuất rồi tải lại → chưa đăng nhập. Ghi kết quả vào commit message.
- [ ] **Step 6: Commit** – `feat(frontend): add login, registration, profile and area switcher`

---

## Phần B – Tìm chuyến (task 11, 12)

### Task B1: Khung transport-service và booking-service, database, route gateway

**Files:**
- Modify: `base-backend/pom.xml` (`<module>services/transport-service</module>`, `<module>services/booking-service</module>`)
- Create: `base-backend/services/transport-service/**` và `base-backend/services/booking-service/**` theo mẫu identity: `pom.xml` (webmvc, actuator, validation, data-jpa, flyway + `flyway-database-postgresql`, postgresql; test: webmvc-test, testcontainers, `testcontainers-postgresql`, `testcontainers-junit-jupiter`; transport thêm `spring-boot-starter-restclient` + `spring-boot-starter-restclient-test`), `TransportServiceApplication`/`BookingServiceApplication`, `application.yml` (port 8082/8083, Hikari 3s, `ddl-auto: validate`, UTC, log pattern, chỉ expose `health`), `application-local.yml` (`TRANSPORT_DB_URL` mặc định `jdbc:postgresql://localhost:5433/transport_db`, user `transport_user`, password `${TRANSPORT_DB_PASSWORD}`; tương tự booking), `db/migration/V1__initial_schema.sql`, `common/web/RequestIdFilter`, `common/error/*` (sao chép), bean `Clock`, test `…ApplicationTests`, `TestcontainersConfiguration`, `DatabaseIntegrationTest`, `RequestIdFilterTest`, `GlobalExceptionHandlerTest` + `ErrorProbeController` (sao chép, đổi package).
- Create: `base-backend/docker/postgres/init/02-transport.sh`, `03-booking.sh` (mẫu `01-identity.sh`; `CREATE ROLE`/`CREATE DATABASE` chỉ khi chưa có – dùng `SELECT ... WHERE NOT EXISTS` + `\gexec` – để chạy lại tay được trên volume cũ)
- Modify: `base-backend/docker-compose.yml` (thêm `TRANSPORT_DB_PASSWORD`, `BOOKING_DB_PASSWORD` bắt buộc `:?`), `base-backend/.env.example`
- Modify: `base-backend/api-gateway/src/main/resources/application.yml`, `RoutingTest.java`

**Interfaces:**
- Produces:
  - Gateway: route `transport` – `uri ${TRANSPORT_SERVICE_URL:http://localhost:8082}`, `Path=/api/trips/**,/api/providers/**,/api/routes/**,/api/vehicles/**,/api/stops/**`; route `transport-health` `Path=/api/health/transport` → `SetPath=/actuator/health`; route `booking-health` `Path=/api/health/booking` → booking `${BOOKING_SERVICE_URL:http://localhost:8083}` `/actuator/health`. Không route nào cho `/internal/**`.
  - Hai service khởi động độc lập, health UP, Problem Details giống identity.

- [ ] **Step 1: Viết test thất bại**
  - Các test sao chép trong hai service (context, health UP với DB, chỉ expose health, Problem Details: 422/400/404/405/500/requestId).
  - `RoutingTest.forwardsTransportResourcesUnchanged` – `/api/trips/search`, `/api/stops/suggestions` tới stub transport, path giữ nguyên.
  - `RoutingTest.rewritesTransportAndBookingHealth`.
  - `RoutingTest.internalPathsAreNotRouted` – `/internal/inventory/availability/batch` → 404 `ROUTE_NOT_FOUND`, stub không nhận request.
- [ ] **Step 2: Chạy để thấy fail** – `.\mvnw.cmd verify` → FAIL (module chưa có).
- [ ] **Step 3: Tạo module, script init, cấu hình.**
- [ ] **Step 4: Chạy để thấy pass** – `.\mvnw.cmd verify` → `BUILD SUCCESS`, reactor 5 project. Kiểm tra tay trên volume cũ: `docker compose exec postgres sh /docker-entrypoint-initdb.d/02-transport.sh` (và `03`) chạy thành công hai lần liên tiếp; chạy hai service với `local`, `curl.exe http://localhost:8080/api/health/transport` và `/api/health/booking` → `UP`.
- [ ] **Step 5: Commit** – `chore(backend): add transport-service and booking-service skeletons`

### Task B2: booking – Kho ghế theo chuyến và API khởi tạo

**Files:**
- Create: `.../booking/src/main/resources/db/migration/V2__trip_inventory.sql`
- Create: `.../booking/inventory/domain/TripInventory.java`, `TripInventoryStatus.java`, `TripSeat.java`, `TripSeatStatus.java`, `.../booking/inventory/infra/TripInventoryRepository.java`, `TripSeatRepository.java`, `.../booking/inventory/domain/InventoryInitService.java`, `.../booking/inventory/api/InternalInventoryController.java`, `InitInventoryRequest.java`, `InitInventoryResponse.java`, `.../booking/common/web/InternalTokenFilter.java`, `.../booking/inventory/InventoryErrorCodes.java`
- Test: `.../booking/inventory/InventoryInitTest.java`, `.../booking/common/web/InternalTokenFilterTest.java`

**Interfaces:**
- Produces:
  - Bảng `trip_inventory(trip_id uuid pk, provider_id uuid not null, departure_time timestamptz not null, status varchar(20) not null check in ('OPEN','SALE_CLOSED','CANCELLED'), route_stops jsonb not null, cancellation_policy jsonb not null, cancellation_id uuid, cancellation_reason varchar(500), cancelled_at timestamptz, cancellation_summary jsonb, created_at timestamptz not null, updated_at timestamptz not null)`.
  - Bảng `trip_seat(id uuid pk, trip_id uuid not null references trip_inventory, seat_id uuid not null, seat_code varchar(10) not null, deck smallint not null, row_no smallint not null, col_no smallint not null, seat_class_id uuid not null, seat_class_name varchar(50) not null, price bigint not null check (price > 0), status varchar(20) not null check in ('AVAILABLE','HELD','SOLD'), inventory_hold_id uuid, version bigint not null default 0, unique(trip_id, seat_id))`, index `(trip_id, status)`. (Bảng `inventory_hold` thuộc Sprint 3.)
  - `PUT /internal/trips/{tripId}/inventory` body:
    ```
    InitInventoryRequest(
      @NotNull UUID providerId,
      @NotNull Instant departureTime,
      @NotEmpty @Size(max = 100) List<@Valid SeatDto> seats,          // seatId unique
      @Size(min = 2) List<@Valid RouteStopDto> routeStops,            // >=1 isPickup, >=1 isDropoff
      @NotEmpty List<@Valid RefundRuleDto> cancellationPolicy)
    SeatDto(UUID seatId, String seatCode, int deck, int rowNo, int colNo, UUID seatClassId, String seatClassName, @Positive long price)
    RouteStopDto(UUID stopId, String name, int stopSeq, int offsetMin, boolean isPickup, boolean isDropoff)
    RefundRuleDto(@Min(0) int hoursBeforeDeparture, @Min(0) @Max(100) int refundPercent)
    ```
    → tạo mới: `201 InitInventoryResponse(UUID tripId, String status, int seatCount, boolean created)`; đã có (`OPEN`/`SALE_CLOSED`): `200` cùng dữ liệu hiện có, `created = false`, không sửa gì; đã `CANCELLED`: `409 TRIP_INVENTORY_CANCELLED`.
  - `InternalTokenFilter` (servlet filter cho `/internal/**`): header `X-Internal-Token` so với `booking.internal.transport-token = ${TRANSPORT_INTERNAL_TOKEN}` bằng `MessageDigest.isEqual`; thiếu/sai → `401` Problem Details `code` `UNAUTHORIZED`. Thuộc tính rỗng → khởi động thất bại (trừ profile `test`, test đặt giá trị riêng).

- [ ] **Step 1: Viết test thất bại**
  - `InventoryInitTest.createsInventoryAndSeats` – 201, `seatCount` = 3, DB có 3 `trip_seat` `AVAILABLE`, `trip_inventory.status` = `OPEN`.
  - `InventoryInitTest.repeatedInitIsIdempotent` – gọi hai lần → lần 2 `200`, `created` = false, vẫn 3 ghế.
  - `InventoryInitTest.concurrentInitCreatesOnce` – hai thread gọi cùng lúc → tổng số ghế = 3, một response 201 và một 200 (vi phạm unique `trip_id` được bắt và trả 200).
  - `InventoryInitTest.cancelledTripCannotBeReinitialized` – chèn tay `trip_inventory` `CANCELLED` → 409 `TRIP_INVENTORY_CANCELLED`.
  - `InventoryInitTest.validatesSeatsAndStops` – ghế trùng `seatId`, giá 0, không có điểm trả → 422 `VALIDATION_ERROR`.
  - `InternalTokenFilterTest.rejectsMissingAndWrongToken` – thiếu → 401; sai → 401; đúng → đi tiếp.
- [ ] **Step 2: Chạy để thấy fail** – `.\mvnw.cmd -pl services/booking-service test -Dtest=InventoryInitTest,InternalTokenFilterTest` → FAIL.
- [ ] **Step 3: Implement.** Khởi tạo trong một transaction; JSONB ánh xạ bằng `@JdbcTypeCode(SqlTypes.JSON)`.
- [ ] **Step 4: Chạy để thấy pass**; `.\mvnw.cmd -pl services/booking-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** – `feat(booking): add trip inventory and internal initialization API`

### Task B3: booking – Đếm ghế trống theo lô

**Files:**
- Create: `.../booking/inventory/api/AvailabilityBatchRequest.java`, `AvailabilityBatchResponse.java`, `.../booking/inventory/domain/AvailabilityService.java`
- Modify: `InternalInventoryController.java`, `TripSeatRepository.java`, `application.yml` (`booking.sale-cutoff-before-departure: 30m`)
- Test: `.../booking/inventory/AvailabilityBatchTest.java`

**Interfaces:**
- Produces:
  - `POST /internal/inventory/availability/batch` body `AvailabilityBatchRequest(@NotEmpty @Size(max = 200) Set<UUID> tripIds)` → `200 AvailabilityBatchResponse(List<Item> items)`, `Item(UUID tripId, String inventoryStatus /* OPEN | SALE_CLOSED | CANCELLED | NOT_INITIALIZED */, int availableSeats)`; mỗi `tripId` yêu cầu có đúng một item.
  - `availableSeats` = số ghế `AVAILABLE` khi `OPEN` và `clock.instant() < departureTime − 30m`; ngược lại `0`. (Sprint 3 bổ sung ghế `HELD` có lượt giữ quá hạn.)
  - Một câu truy vấn đếm `GROUP BY trip_id` cho cả lô (không truy vấn từng chuyến).

- [ ] **Step 1: Viết test thất bại** – `AvailabilityBatchTest` (clock cố định `2026-12-16T03:00:00Z`):
  - `countsAvailableSeatsPerTrip` – chuyến A 3 ghế (1 `SOLD` chèn tay), chuyến B 2 ghế → A = 2, B = 2.
  - `unknownTripIsNotInitialized` – `inventoryStatus` = `NOT_INITIALIZED`, `availableSeats` = 0.
  - `closedOrCancelledTripHasZero` – `SALE_CLOSED`, `CANCELLED` → 0.
  - `cutoffThirtyMinutesBeforeDeparture` – khởi hành `03:30:00Z` → 0; khởi hành `03:30:01Z` → số ghế thật.
  - `rejectsMoreThan200Ids` – 201 id → 422.
  - `requiresInternalToken` – không token → 401.
- [ ] **Step 2: Chạy để thấy fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy để thấy pass**; `verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** – `feat(booking): add batch seat availability API`

### Task B4: transport – Schema danh mục, mở bán qua booking

**Files:**
- Create: `.../transport/src/main/resources/db/migration/V2__catalog.sql`
- Create: entity + repository theo feature: `provider/` (`Provider`, `ProviderStatus`, `ProviderStaff`, `ProviderStaffPosition`, `CancellationPolicy`), `catalog/` (`Stop`, `Route`, `RouteStop`, `SeatClass`, `VehicleType`, `VehicleLayout`, `Seat`, `Vehicle`), `trip/` (`Trip`, `TripStatus`, `TripFare`), `common/text/TextNormalizer.java`
- Create: `.../transport/inventory/infra/BookingInventoryClient.java`, `BookingClientConfig.java`, `.../transport/trip/domain/TripOpeningService.java`, `.../transport/trip/TripErrorCodes.java`
- Modify: `application.yml` (`transport.booking.base-url: ${BOOKING_SERVICE_URL:http://localhost:8083}`, `transport.booking.internal-token: ${TRANSPORT_INTERNAL_TOKEN}`, `transport.booking.search-timeout: 2s`, `transport.booking.command-timeout: 10s`)
- Test: `.../transport/common/text/TextNormalizerTest.java`, `.../transport/trip/TripOpeningServiceTest.java`

**Interfaces:**
- Produces:
  - Bảng (snake_case, UUID pk, `created_at`/`updated_at`):
    - `provider(id, name varchar(150), status check in ('PENDING','APPROVED','SUSPENDED'), phone, email)`; `provider_staff(provider_id fk, user_id uuid, position check in ('MANAGER','STAFF'), pk(provider_id,user_id))`; `cancellation_policy(id, provider_id unique fk, rules jsonb not null)`.
    - `stop(id, name varchar(150), name_normalized varchar(150) not null, province varchar(100), address varchar(255))`, index `(name_normalized)`.
    - `route(id, provider_id fk, name varchar(150), status check in ('ACTIVE','INACTIVE'))`; `route_stop(route_id fk, stop_seq smallint, stop_id fk, offset_min int not null check (offset_min >= 0), is_pickup bool, is_dropoff bool, pk(route_id, stop_seq), unique(route_id, stop_id))`.
    - `seat_class(id, provider_id fk, name varchar(50), amenities varchar(500))`; `vehicle_type(id, provider_id fk, name varchar(100))`; `vehicle_layout(id, provider_id fk, name varchar(100))`; `seat(id, layout_id fk, seat_code varchar(10), deck smallint, row_no smallint, col_no smallint, seat_class_id fk, unique(layout_id, seat_code))`; `vehicle(id, provider_id fk, vehicle_type_id fk, layout_id fk, plate varchar(20) unique, status check in ('ACTIVE','INACTIVE'))`.
    - `trip(id, provider_id fk, route_id fk, vehicle_id fk, departure_time timestamptz, status check in ('DRAFT','ON_SALE','SALE_CLOSED','DEPARTED','COMPLETED','CANCELLING','CANCELLED'), unique(vehicle_id, departure_time))`, index `(route_id, departure_time)`; `trip_fare(trip_id fk, seat_class_id fk, price bigint check (price > 0), pk(trip_id, seat_class_id))`.
  - `TextNormalizer.normalize(String) -> String`: lowercase, bỏ dấu (Unicode NFD, xoá combining marks), `đ`/`Đ` → `d`, gộp khoảng trắng, trim.
  - `record InitInventoryPayload(UUID providerId, Instant departureTime, List<Seat> seats, List<RouteStop> routeStops, List<RefundRule> cancellationPolicy)` với các record lồng nhau cùng tên trường như `InitInventoryRequest` của Task B2 (transport có bản sao riêng, không dùng chung code); `record InitResult(String status, int seatCount, boolean created)`.
  - `BookingInventoryClient` (`RestClient`, header `X-Internal-Token`, chuyển tiếp `X-Request-Id` từ MDC):
    - `InitResult initInventory(UUID tripId, InitInventoryPayload payload)` – timeout `command-timeout`; `409` → `ApiException(409, TRIP_INVENTORY_CANCELLED)`; lỗi kết nối/timeout/5xx → `BookingUnavailableException`.
    - `Map<UUID, Availability> availability(Collection<UUID> tripIds)` – tự chia lô 200, timeout `search-timeout`, lỗi → `BookingUnavailableException`; `record Availability(String inventoryStatus, int availableSeats)`.
  - `TripOpeningService.open(UUID tripId)`: kiểm tra `Trip.status = DRAFT`, nhà xe `APPROVED`, có giá cho **mọi** hạng ghế trong sơ đồ của xe, nhà xe có `CancellationPolicy`, `departureTime` ở tương lai → dựng payload (ghế từ layout của xe + giá từ `trip_fare`, `routeStops` từ `route_stop` + tên điểm, `cancellationPolicy` từ `rules`) → gọi `initInventory` (ngoài transaction) → `UPDATE trip SET status='ON_SALE' WHERE id=? AND status='DRAFT'`. Vi phạm điều kiện → `ApiException(409, TRIP_NOT_OPENABLE)` kèm lý do trong `detail`.

- [ ] **Step 1: Viết test thất bại**
  - `TextNormalizerTest` – `"  Bến xe  Mỹ Đình "` → `"ben xe my dinh"`; `"ĐÀ NẴNG"` → `"da nang"`.
  - `TripOpeningServiceTest` (Testcontainers + stub booking bằng `MockRestServiceServer` hoặc JDK `HttpServer` như `StubUpstream` của gateway):
    - `opensDraftTripAndSendsFullConfiguration` – stub ghi nhận body: đủ ghế của layout, giá đúng theo hạng, `routeStops` có tên và cờ đón/trả, `cancellationPolicy` đúng; header `X-Internal-Token`; sau đó `Trip.status` = `ON_SALE`.
    - `retryAfterBookingAlreadyInitializedSucceeds` – stub trả `200 created=false` → vẫn `ON_SALE`.
    - `missingFareForSeatClassIsRejected` – 409 `TRIP_NOT_OPENABLE`, stub không nhận request.
    - `unapprovedProviderIsRejected`.
    - `bookingDownKeepsTripDraft` – stub đóng cổng → `BookingUnavailableException`, `Trip.status` vẫn `DRAFT`.
    - `cancelledInventoryIsReported` – stub 409 → `ApiException` `TRIP_INVENTORY_CANCELLED`, trip vẫn `DRAFT`.
- [ ] **Step 2: Chạy để thấy fail** – `.\mvnw.cmd -pl services/transport-service test` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy để thấy pass**; `verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** – `feat(transport): add catalog schema and open trips for sale via booking`

### Task B5: transport – Tìm chuyến, chi tiết chuyến, gợi ý điểm

**Files:**
- Create: `.../transport/trip/api/TripSearchController.java`, `TripSearchQuery.java`, `TripSearchItem.java`, `TripDetailResponse.java`, `.../transport/trip/domain/TripSearchService.java`, `.../transport/trip/infra/TripSearchRepository.java`, `.../transport/catalog/api/StopSuggestionController.java`, `StopSuggestion.java`, `.../transport/common/api/PageResponse.java`
- Modify: `application.yml` (`transport.search.zone: Asia/Ho_Chi_Minh`, `transport.search.max-passengers: 5`)
- Test: `.../transport/trip/TripSearchTest.java`, `.../transport/trip/TripDetailTest.java`, `.../transport/catalog/StopSuggestionTest.java`

**Interfaces:**
- Consumes: B4 `BookingInventoryClient.availability`, entity, `TextNormalizer`.
- Produces:
  - `GET /api/trips/search?originStopId&destinationStopId&date&passengers&page&size` (công khai). Ràng buộc: hai điểm khác nhau; `date` (`yyyy-MM-dd`) không trước ngày hôm nay theo `transport.search.zone`; `passengers` 1–5; vi phạm → 422.
  - Chuyến ứng viên: `Trip.status = ON_SALE`; tuyến chứa điểm đi (`is_pickup`) đứng trước điểm đến (`is_dropoff`); giờ đi tại điểm đi = `departure_time + origin.offset_min` nằm trong `[date 00:00, date+1 00:00)` theo `Asia/Ho_Chi_Minh` **và** sau `clock.instant()`.
  - `TripSearchItem(UUID tripId, UUID providerId, String providerName, String routeName, StopRef origin, StopRef destination, Instant departureTime /* tại điểm đi */, Instant arrivalTime /* departure_time + destination.offset_min */, int durationMinutes, long priceFrom /* giá nhỏ nhất */, Integer availableSeats /* null khi không rõ */, boolean availabilityKnown)`; `StopRef(UUID stopId, String name)`.
  - Booking trả được: bỏ chuyến có `availableSeats < passengers`. Booking lỗi: giữ tất cả, `availableSeats = null`, `availabilityKnown = false`, log `WARN` kèm `requestId`. Sắp theo `departureTime` tăng dần; phân trang **sau** khi lọc; trả `PageResponse<TripSearchItem>`.
  - `GET /api/trips/{tripId}?originStopId&destinationStopId` (công khai) → `TripDetailResponse(tripId, providerName, vehicleTypeName, routeName, origin, destination, departureTime, arrivalTime, durationMinutes, List<SeatClassFare> seatClasses /* name, amenities, price */, List<StopPoint> pickupPoints /* các điểm is_pickup từ đầu tuyến tới trước điểm đến, kèm giờ */, List<StopPoint> dropoffPoints /* các điểm is_dropoff sau điểm đi, kèm giờ */, Integer availableSeats, boolean availabilityKnown)`. Chuyến không ở `ON_SALE`/`SALE_CLOSED` hoặc cặp điểm không thuộc tuyến → 404 `TRIP_NOT_FOUND`.
  - `GET /api/stops/suggestions?query&originStopId` (công khai): `query` chuẩn hoá bằng `TextNormalizer`, khớp `name_normalized LIKE %query%`, ưu tiên khớp đầu chuỗi; có `originStopId` → chỉ các điểm `is_dropoff` đứng sau điểm đi trên tuyến `ACTIVE` có chuyến `ON_SALE`; tối đa 10; `query` rỗng + có `originStopId` → 10 điểm đến đầu tiên theo tên. → `List<StopSuggestion(UUID stopId, String name, String province)>`.

- [ ] **Step 1: Viết test thất bại** – dữ liệu dựng trong test; clock cố định `2026-12-16T03:00:00Z` (10:00 giờ Việt Nam); stub booking.
  - `TripSearchTest.findsTripsBetweenStopsOnDate` – trả đúng chuyến, `departureTime`/`arrivalTime` cộng `offset_min`, `durationMinutes`, `priceFrom` = giá nhỏ nhất.
  - `TripSearchTest.usesVietnamDateBoundaries` – chuyến đi lúc `2026-12-17T16:30:00Z` (23:30 ngày 17 giờ VN) có ở `date=2026-12-17`; chuyến `2026-12-17T17:10:00Z` (00:10 ngày 18 giờ VN) có ở `date=2026-12-18`, không có ở ngày 17.
  - `TripSearchTest.reverseDirectionNotReturned` – điểm đến đứng trước điểm đi trên tuyến → không có.
  - `TripSearchTest.filtersByPassengerCount` – booking trả 2 ghế, `passengers=3` → không có.
  - `TripSearchTest.bookingDownReturnsUnknownAvailability` – stub đóng cổng → 200, `availabilityKnown` = false, `availableSeats` = null, không lọc theo số khách.
  - `TripSearchTest.excludesNonOnSaleAndDepartedTrips` – `DRAFT`, `CANCELLING`, chuyến đã qua giờ → không có.
  - `TripSearchTest.validatesQuery` – cùng điểm, `passengers=6`, ngày hôm qua → 422.
  - `TripSearchTest.paginatesAfterFiltering` – 25 chuyến hợp lệ, `size=20` → trang 0 có 20, `totalElements` = 25, `totalPages` = 2.
  - `TripSearchTest.batchesAvailabilityCalls` – 250 chuyến ứng viên → booking nhận 2 request (200 + 50).
  - `TripDetailTest.returnsPickupAndDropoffPointsWithTimes`, `› unknownPairReturns404`, `› draftTripReturns404`.
  - `StopSuggestionTest.matchesWithoutDiacritics` – `query="my dinh"` → "Bến xe Mỹ Đình"; `query="ĐÌNH"` → cũng trả.
  - `StopSuggestionTest.limitsDestinationsToReachableStops` – có `originStopId` → chỉ điểm đến hợp lệ sau điểm đi.
- [ ] **Step 2: Chạy để thấy fail.**
- [ ] **Step 3: Implement.** Truy vấn ứng viên bằng SQL/JPQL một lần (join `route_stop` hai lần cho điểm đi và điểm đến, tính giờ trong SQL bằng tham số `from`/`to` đã quy đổi UTC từ `date` + `zone`); lọc, sắp xếp, phân trang trong bộ nhớ sau khi có số ghế trống (số chuyến một tuyến/ngày nhỏ).
- [ ] **Step 4: Chạy để thấy pass**; `verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** – `feat(transport): add trip search, trip detail and stop suggestions`

### Task B6: transport – Dữ liệu mẫu và tự mở bán ở profile local

**Files:**
- Create: `.../transport/src/main/resources/db/seed/V1000__local_demo_catalog.sql`
- Create: `.../transport/demo/DemoTripGenerator.java`, `.../transport/demo/DemoSeedProperties.java`
- Modify: `application-local.yml` (`spring.flyway.locations: classpath:db/migration,classpath:db/seed`, `transport.demo.enabled: true`, `transport.demo.days-ahead: 14`, `transport.demo.interval: 10m`)
- Test: `.../transport/demo/DemoTripGeneratorTest.java`

**Interfaces:**
- Consumes: B4 `TripOpeningService`.
- Produces:
  - Seed SQL (UUID cố định): 2 nhà xe hư cấu `APPROVED` ("Nhà xe Demo Bắc Nam", "Limousine Demo Hà Thành") kèm `CancellationPolicy` mặc định `[{"hoursBeforeDeparture":24,"refundPercent":90},{"hoursBeforeDeparture":4,"refundPercent":50}]`; `ProviderStaff` `MANAGER` cho `userId` `00000000-0000-0000-0000-00000000a002` (Task A6); ≥ 8 điểm dừng (Hà Nội: Bến xe Mỹ Đình, Bến xe Giáp Bát, Bến xe Nước Ngầm; Hải Phòng: Bến xe Niệm Nghĩa; Ninh Bình: Bến xe Ninh Bình; Thanh Hoá: Bến xe phía Bắc Thanh Hoá; …) với `name_normalized`; 3 tuyến có điểm giữa (Hà Nội → Hải Phòng, Hà Nội → Ninh Bình → Thanh Hoá, và chiều ngược Hải Phòng → Hà Nội); 2 hạng ghế mỗi nhà xe; 2 sơ đồ (xe giường 34 chỗ, limousine 9 chỗ); 4 xe.
  - `DemoTripGenerator` (`@ConditionalOnProperty(name = "transport.demo.enabled", havingValue = "true")`, chỉ bật trong `application-local.yml`; test bật bằng thuộc tính): khi khởi động và mỗi `interval`: với từng tuyến mẫu và các giờ chạy cố định trong ngày (giờ VN: 06:00, 09:30, 14:00, 21:00 – lịch theo tuyến ghi trong code), tạo `Trip` `DRAFT` + `TripFare` cho hôm nay … +13 ngày nếu chưa có (unique `(vehicle_id, departure_time)` bảo đảm idempotent); rồi gọi `TripOpeningService.open` cho mọi chuyến mẫu `DRAFT` còn ở tương lai; `BookingUnavailableException` → log `WARN` một dòng, thử lại ở lượt sau.

- [ ] **Step 1: Viết test thất bại** – `DemoTripGeneratorTest` (`@ActiveProfiles({"test","local-seed"})` với `application-local-seed.yml` trong `src/test/resources` bật `classpath:db/seed`, `@TestPropertySource(properties = "transport.demo.enabled=true")`, clock cố định, stub booking; gọi trực tiếp phương thức chạy một lượt của generator thay vì chờ lịch):
  - `generatesFourteenDaysOfTrips` – số chuyến = số (tuyến × giờ chạy) × 14 (trừ giờ đã qua của hôm nay).
  - `isIdempotent` – chạy hai lần → không tăng số chuyến.
  - `opensDraftTripsWhenBookingAvailable` – stub 201 → tất cả `ON_SALE`.
  - `keepsDraftWhenBookingDownAndRetriesLater` – lượt 1 stub đóng → `DRAFT`; lượt 2 stub mở → `ON_SALE`.
- [ ] **Step 2: Chạy để thấy fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy để thấy pass**; `.\mvnw.cmd verify` → `BUILD SUCCESS`. Kiểm tra tay: chạy booking rồi transport (profile `local`), `curl.exe "http://localhost:8080/api/trips/search?originStopId=<Mỹ Đình>&destinationStopId=<Niệm Nghĩa>&date=<hôm nay+1>&passengers=2"` → có chuyến, `availabilityKnown: true`.
- [ ] **Step 5: Commit** – `feat(transport): seed local demo catalog and open demo trips`

### Task B7: frontend – Tìm chuyến, kết quả, chi tiết chuyến

**Files:**
- Create: `base-frontend/src/areas/customer/trips/api.ts`, `types.ts`, `SearchForm.tsx`, `StopAutocomplete.tsx`, `TripCard.tsx`, `base-frontend/src/areas/customer/pages/SearchResultsPage.tsx`, `TripDetailPage.tsx`, `base-frontend/src/shared/lib/format.ts`
- Modify: `base-frontend/src/areas/customer/pages/CustomerHomePage.tsx`, `base-frontend/src/areas/customer/routes.tsx`
- Test: `shared/lib/format.test.ts`, `areas/customer/trips/SearchForm.test.tsx`, `areas/customer/pages/SearchResultsPage.test.tsx`, `areas/customer/pages/TripDetailPage.test.tsx`

**Interfaces:**
- Consumes: B5 API (qua `apiFetch` + TanStack Query).
- Produces:
  - `format.ts`: `formatVnd(amount: number): string` (`Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })`), `formatTime(iso: string): string` (`HH:mm`, `timeZone: 'Asia/Ho_Chi_Minh'`), `formatDate(iso: string): string`, `formatDuration(minutes: number): string` (`"2 giờ 15 phút"`), `todayInVietnam(): string` (`yyyy-MM-dd`).
  - `api.ts`: `useStopSuggestions(query: string, originStopId?: string)` (debounce 250 ms, bật khi `query.length >= 2` hoặc có `originStopId`), `useTripSearch(params: TripSearchParams)`, `useTripDetail(tripId, originStopId, destinationStopId)`; query key gồm toàn bộ tham số.
  - Trang chủ khách (`/`): `SearchForm` – điểm đi, điểm đến (`StopAutocomplete` dựa trên Mantine `Autocomplete`/`Select` có tìm kiếm), ngày (`TextInput type="date"`, `min` = hôm nay theo giờ VN), số khách 1–5 (`NumberInput`). Kiểm tra ở client: đủ trường, hai điểm khác nhau. Gửi → `/search?origin=&destination=&date=&passengers=` (thêm `originName`, `destinationName` để hiển thị).
  - `/search`: đọc tham số từ URL (tải lại trang giữ kết quả); danh sách `TripCard` (nhà xe, giờ đi → giờ đến, thời lượng, điểm đi/đến, "Giá từ …", "Còn N ghế"); `availabilityKnown = false` → nhãn "Chưa rõ số ghế trống" và nút xem chi tiết vẫn bật; không có kết quả → `EmptyState` "Không có chuyến phù hợp" + nút "Đổi điều kiện tìm"; nút "Xem thêm" khi còn trang.
  - `/trips/:tripId?origin=&destination=`: thông tin chuyến, bảng hạng ghế + giá + tiện ích, danh sách điểm đón/trả kèm giờ, nút "Chọn ghế (sắp có)" bị tắt; 404 → `EmptyState` "Không tìm thấy chuyến".
  - Không cần đăng nhập cho cả ba trang (nằm ngoài `RequireRole`).

- [ ] **Step 1: Viết test thất bại**
  - `format.test.ts` – `formatVnd(150000)` khớp `/150\.000\s₫/`; `formatTime("2026-12-17T16:30:00Z")` = `"23:30"`; `formatDuration(135)` = `"2 giờ 15 phút"`.
  - `SearchForm.test › requiresDifferentStops` – chọn cùng một điểm → lỗi "Điểm đi và điểm đến phải khác nhau", không điều hướng.
  - `SearchForm.test › navigatesWithQueryParams`.
  - `SearchResultsPage.test › rendersTripsFromUrlParams` – mock API, hiển thị giờ đi theo giờ VN và "Còn 12 ghế".
  - `SearchResultsPage.test › emptyStateWhenNoTrips`.
  - `SearchResultsPage.test › unknownAvailabilityLabel`.
  - `TripDetailPage.test › showsPickupDropoffAndFares`, `› notFoundState`, `› seatSelectionIsDisabled`.
- [ ] **Step 2: Chạy để thấy fail** – `npm run test -- src/areas/customer src/shared/lib` → FAIL.
- [ ] **Step 3: Implement** (CSS Modules cho phần tuỳ biến, theo Hybrid UI Architecture; giao diện mobile-first của khu vực khách).
- [ ] **Step 4: Chạy để thấy pass** – `npm run verify` → exit 0.
- [ ] **Step 5: Kiểm tra tay** ở khung 390×844 và desktop: tìm chuyến mẫu, xem kết quả, mở chi tiết; tắt booking-service → kết quả vẫn hiện với "Chưa rõ số ghế trống".
- [ ] **Step 6: Commit** – `feat(frontend): add trip search, results and trip detail pages`

---

## Phần C – Hoàn tất

### Task C1: README, kiểm tra end-to-end, CI

**Files:**
- Modify: `base-backend/README.md`, `base-frontend/README.md`, `README.md`, `base-backend/.env.example`, `base-frontend/.env.example`
- Modify (nếu cần): `.github/workflows/backend.yml` (đặt `TRANSPORT_INTERNAL_TOKEN` giả cho test nếu test đọc từ môi trường – ưu tiên để test tự đặt thuộc tính, không cần sửa CI)

**Interfaces:** Consumes mọi task trước.

- [ ] **Step 1: Cập nhật README backend** – bảng ứng dụng và cổng (8080–8083); biến môi trường mới (`TRANSPORT_DB_PASSWORD`, `BOOKING_DB_PASSWORD`, `TRANSPORT_INTERNAL_TOKEN`, `IDENTITY_JWT_PRIVATE_KEY`, `IDENTITY_JWT_KEY_ID`, `TRANSPORT_SERVICE_URL`, `BOOKING_SERVICE_URL`); cách tạo database trên volume cũ (`docker compose exec postgres sh /docker-entrypoint-initdb.d/02-transport.sh`); thứ tự chạy (booking → transport → identity → gateway); tài khoản mẫu `*@demo.local` / `Demo@12345` (chỉ profile `local`); route mới; quy ước token (15 phút, cookie `tp_refresh`, xoay vòng); mã lỗi mới của identity, booking, transport; cách sinh khoá RS256 cho môi trường không phải `local` (`openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048`).
- [ ] **Step 2: Cập nhật README frontend** – bỏ phần đăng nhập giả và `VITE_ENABLE_MOCK_AUTH`; mô tả phiên đăng nhập (token trong bộ nhớ, refresh cookie, Web Locks); trang mới.
- [ ] **Step 3: Kiểm tra toàn bộ** – `.\mvnw.cmd clean verify` (trong `base-backend`) → `BUILD SUCCESS`; `npm run verify` (trong `base-frontend`) → exit 0.
- [ ] **Step 4: Kiểm tra end-to-end thủ công** (kịch bản demo task 14): PostgreSQL + 4 service (profile `local`) + `npm run dev`:
  - Đăng ký tài khoản mới → đăng nhập → sửa họ tên, số điện thoại → đổi mật khẩu → đăng xuất → đăng nhập lại.
  - Đăng nhập `provider@demo.local` → chuyển giữa khu vực Khách hàng và Nhà cung cấp; `customer@demo.local` vào `/admin` → 403; gọi `GET /api/users` bằng token customer → 403 Problem Details.
  - Không đăng nhập: tìm chuyến theo ngày mai → xem danh sách → mở chi tiết (nhà xe, giờ đi/đến, thời lượng, điểm đón/trả, giá); tìm ngày không có chuyến → trạng thái không có kết quả.
  - Tắt booking-service → tìm chuyến vẫn trả danh sách "Chưa rõ số ghế trống".
  - Log gateway và các service có cùng `requestId` cho một lần tìm chuyến.
  Dừng mọi tiến trình đã khởi động.
- [ ] **Step 5: Commit** – `git add -- base-backend/README.md base-frontend/README.md README.md base-backend/.env.example base-frontend/.env.example` · `docs: document Sprint 1 authentication and trip search`
- [ ] **Step 6: Push và CI** – chỉ khi chủ dự án đồng ý: `git push origin base`, xác nhận `Frontend CI` và `Backend CI` xanh.

**Acceptance (Sprint 1):** task 9–12 đạt theo kịch bản demo task 14; `clean verify` và `npm run verify` xanh; Review Focus 1–5 có test pass.

---

## Đối chiếu với tài liệu thiết kế

| Yêu cầu | Task |
|---|---|
| Design §12.1, ADR-002 §19: RS256, JWKS, claim `roles` | A2 |
| Task 9: đăng ký/đăng nhập/đăng xuất, băm mật khẩu, lỗi trùng email/sai mật khẩu | A3, A4, A8 |
| Task 10: hồ sơ, đổi mật khẩu, chặn API/trang theo vai trò, tài khoản mẫu | A5, A6, A7, A8 |
| Design §4: service, cổng, database, route gateway, `/internal/**` không route | B1 |
| Design §5.2, §6.2, §6.3, §8.1, §11.2: `TripInventory`, `TripSeat`, API khởi tạo idempotent, tombstone tôn trọng | B2 |
| Design §8.2, §11.2, PC13: số ghế trống theo lô, mốc 30 phút | B3 |
| Design §5.1, §6.1, §7.1 (T1), §8.1: danh mục, `TripStatus`, chốt cấu hình bán, mở bán qua booking | B4 |
| Design §8.2, ADR-002 §5.2: tìm chuyến, `UNKNOWN` khi booking lỗi, gợi ý khi nhập | B5, B7 |
| Design §8.2: seed qua API nội bộ thật; Task 11: dữ liệu mẫu | B6 |
| Task 12: form, danh sách, chi tiết, không cần đăng nhập, trạng thái không có kết quả | B7 |
| ADR-002 §18: `X-Internal-Token` | B2, B4 |
| Design §14.1: Testcontainers, `Clock` điều khiển được | Mọi task backend |

Ngoài phạm vi Sprint 1 (theo Design §14): giữ ghế, đơn, thanh toán, simulator (Sprint 3); cổng nhà xe, đóng/mở bán qua API công khai, cấp vai trò `provider` qua identity, lọc/sắp xếp (Sprint 2); huỷ vé, huỷ chuyến (Sprint 4). Transport và booking chưa cần Spring Security ở Sprint 1 vì chưa có API công khai cần đăng nhập.
