# Provider Onboarding Implementation Plan (Sprint 1 – task 15)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người dùng đã đăng nhập nộp hồ sơ nhà xe. Admin xem rồi duyệt, hoặc từ chối kèm lý do. Khi duyệt, người nộp thành `ProviderStaff` `MANAGER`, nhận vai trò `provider` và nhà xe có chính sách huỷ mặc định. Chỉ nhà xe `APPROVED` mới mở bán được chuyến (task 15, Sprint 1).

**Architecture:** `transport-service` sở hữu `Provider` và `ProviderStaff`. Hồ sơ là chính dòng `provider`, thêm cột người nộp, mã số thuế, địa chỉ, thông tin duyệt và `version`. `transport-service` lần đầu trở thành resource server (JWT RS256 qua JWKS, như `ride-service`). Endpoint tìm chuyến vẫn công khai. Khi admin duyệt, transport gọi API nội bộ mới của identity (`POST /internal/users/{userId}/roles`) để cấp vai trò `provider`. Frontend thêm trang nộp hồ sơ ở khu vực khách và trang duyệt nhà xe ở khu vực Admin, theo mẫu duyệt tài xế.

**Tech Stack:** Java 21, Spring Boot 4.2, Spring Security 7 (resource server), Spring Data JPA, Flyway, PostgreSQL 19, Testcontainers 2, `RestClient`. Frontend: React 19, TypeScript, Mantine 9, TanStack Query, React Router, Vitest.

**Spec:**
- `docs/coach-booking-design-plan/coach-booking-design.md`: §5.1 (`Provider`, `ProviderStaff`), §6.1 (`DRAFT → ON_SALE` cần nhà xe đã duyệt), §12.1, §12.3, §12.4 (vai trò nhà xe), §14 (chính sách huỷ mặc định).
- `docs/architecture/decisions/ADR-002-transport-and-booking-service-boundaries.md`: §16 (`Provider` thuộc transport), §18 (xác thực nội bộ), §19 (xác thực người dùng).
- `docs/product/task-de-tai-transportation-platform.xlsx`, dòng STT 15.
- Mẫu đã chạy: luồng duyệt tài xế của `ride-service` (`DriverReviewService`, `DriverRepository.changeStatus`, `DriverAdminController`) và trang `DriverReview*Page` ở frontend.

## Quyết định bổ sung (designer call)

| # | Quyết định |
|---|---|
| P1 | Hồ sơ lưu ngay trên bảng `provider` (migration `V3__provider_application.sql`). `status` thêm `REJECTED` (giữ `PENDING`, `APPROVED`, `SUSPENDED`). Cột mới: `applicant_user_id uuid UNIQUE NULL`, `tax_code varchar(14) NULL`, `address varchar(255) NULL`, `rejection_reason varchar(500) NULL`, `submitted_at`, `reviewed_at timestamptz NULL`, `reviewed_by uuid NULL`, `version bigint NOT NULL DEFAULT 0`. Thêm unique index một phần trên `tax_code` khi khác null. Nhà xe seed giữ các cột mới là null |
| P2 | Trường hồ sơ: `name` (1–150 ký tự sau trim), `taxCode` khớp `^\d{10}(-\d{3})?$` (MST 10 số hoặc 10-3), `address` (1–255), `phone` khớp `^0\d{9,10}$`, `email` (`@Email`, tối đa 254). Mã số thuế trùng với nhà xe khác → `409 TAX_CODE_ALREADY_REGISTERED`, kể cả khi hai người nộp cùng lúc (bắt vi phạm unique) |
| P3 | Mỗi người dùng một hồ sơ. Hồ sơ `PENDING` hoặc `REJECTED` nộp lại được: về `PENDING`, xoá `rejectionReason`, `submittedAt` mới, `version` tăng. Hồ sơ `APPROVED` hoặc `SUSPENDED` → `409 PROVIDER_APPLICATION_LOCKED`. Người đã là `ProviderStaff` của một nhà xe nhưng chưa có hồ sơ (ví dụ `provider@demo.local`) → `409 ALREADY_PROVIDER_STAFF` |
| P4 | Duyệt và từ chối phải nêu `expectedVersion` (phiên bản admin đã xem), cập nhật có điều kiện `status = PENDING and version = expectedVersion`. Hồ sơ đã nộp lại trong lúc admin đang xem → `409 PROVIDER_APPLICATION_CHANGED`. Hồ sơ không còn `PENDING` → `409 PROVIDER_NOT_PENDING` |
| P5 | Duyệt làm trong một transaction: cập nhật có điều kiện → chèn `provider_staff(provider, applicant, MANAGER)` → tạo chính sách huỷ mặc định nếu chưa có (`[{"hoursBeforeDeparture":24,"refundPercent":90},{"hoursBeforeDeparture":4,"refundPercent":50}]`, giống seed) → gọi identity cấp vai trò. Identity lỗi hoặc không phản hồi → rollback, trả `503 IDENTITY_UNAVAILABLE`, hồ sơ vẫn `PENDING`, admin bấm lại. Cấp vai trò idempotent, nên nếu commit lỗi sau khi đã cấp vai trò thì chỉ còn một vai trò thừa: vô hại, vì quyền trên dữ liệu luôn kiểm tra qua `ProviderStaff` (§12.4) |
| P6 | API nội bộ của identity: `POST /internal/users/{userId}/roles`, body `{"role":"provider"}` → `204`, idempotent. Chỉ cấp được `provider` (vai trò khác → `422 ROLE_NOT_GRANTABLE`); user không tồn tại → `404 USER_NOT_FOUND`. Xác thực bằng `X-Internal-Token` = `IDENTITY_INTERNAL_TOKEN` (secret riêng cho transport khi gọi identity, §12.4 mục 4), so sánh thời gian hằng, thiếu thì identity dừng khi khởi động. Gỡ vai trò và tra cứu email để sau (chưa task nào cần) |
| P7 | Đường dẫn (gateway đã route `/api/providers/**` sang transport): người nộp dùng `GET`/`PUT /api/providers/me/application` (đã đăng nhập, vai trò bất kỳ). Admin dùng `GET /api/providers?status=&page=&size=`, `GET /api/providers/{providerId}`, `POST /api/providers/{providerId}/approve`, `POST /api/providers/{providerId}/reject` |
| P8 | Vai trò mới có hiệu lực khi làm mới token (§12.4 mục 3). Trang hồ sơ ở frontend, khi thấy `APPROVED` mà người dùng chưa có `provider`, hiện nút "Vào khu vực Nhà xe". Nút này gọi `authApi.refresh()`, rồi `applySession`, rồi chuyển tới `/provider`, không phải đăng nhập lại |

## Global Constraints

- Mã backend trong `base-backend/`, chạy Maven bằng `.\mvnw.cmd`. Frontend trong `base-frontend/`, cổng chất lượng là `npm run verify`.
- Không thêm dependency ngoài. `transport-service` chỉ thêm các starter `ride-service` đang dùng: `spring-boot-starter-security`, `spring-boot-starter-oauth2-resource-server`, test `spring-boot-starter-security-test`. Version chỉ khai báo ở `base-backend/pom.xml`. Frontend không thêm dependency.
- Không có module dùng chung: transport **sao chép** `SecurityConfig`, `JwtDecoderConfig`, `ProblemDetailsSecurityHandler` và test support `TestJwtConfig`, `TestTokens` của ride, đổi package thành `com.transportation.transport`. Identity sao chép `InternalTokenFilter` của booking.
- ID là UUID sinh trong ứng dụng; thời điểm là `Instant`/`timestamptz` UTC; JSON camelCase; enum trong JSON viết hoa. Lỗi theo RFC 9457 Problem Details, có `code`, `requestId`, `errors`. `detail` viết tiếng Anh; frontend hiển thị tiếng Việt theo `code`.
- Pagination: `{content, page, size, totalElements, totalPages, first, last}`, `page` từ 0, `size` mặc định 20, tối đa 100.
- Thời gian lấy từ bean `java.time.Clock`. Người dùng luôn lấy từ `sub` của token, không bao giờ từ body hay path.
- `/internal/**` không có route ở gateway. Secret chỉ đọc từ biến môi trường, không có giá trị mặc định trong repo.
- Mỗi task kết thúc bằng một commit theo đường dẫn cụ thể (không `git add -A`). Message kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push khi chưa được đồng ý.

## Review Focus

1. Hai admin cùng xử lý một hồ sơ (cùng duyệt, hoặc một người duyệt một người từ chối) → chỉ một thao tác thành công, thao tác kia nhận `409 PROVIDER_NOT_PENDING`; chỉ có một dòng `provider_staff` và một chính sách huỷ. *(Task 4: `concurrentApproveAndRejectOnlyOneWins`)*
2. Người nộp sửa hồ sơ sau khi admin đã mở xem → admin duyệt bằng `version` cũ thì nhận `409 PROVIDER_APPLICATION_CHANGED`, hồ sơ vẫn `PENDING`. *(Task 4: `staleVersionIsRejected`)*
3. Identity sập đúng lúc duyệt → `503 IDENTITY_UNAVAILABLE`, hồ sơ vẫn `PENDING`, không có dòng `provider_staff`; duyệt lại khi identity đã lên thì thành công. *(Task 4: `identityDownKeepsApplicationPending`)*
4. Hai người nộp cùng mã số thuế → người sau nhận `409 TAX_CODE_ALREADY_REGISTERED`; một người nộp lại với chính mã số thuế của mình thì không bị coi là trùng. *(Task 3: `taxCodeOfAnotherProviderIsRejected`, `resubmittingOwnTaxCodeIsAllowed`)*
5. Thêm bảo mật vào transport không được làm hỏng tìm chuyến công khai: khách ẩn danh vẫn gọi được `/api/trips/search`, `/api/trips/{id}`, `/api/stops/suggestions`. Customer gọi API admin → `403`; ẩn danh gọi `/api/providers/me/application` → `401`, cả hai đều là Problem Details. *(Task 2: `SecurityTest`)*

---

## Tổng quan

| Phần | Task | Kết quả |
|---|---|---|
| A. Backend | 1–4 | Identity cấp vai trò qua API nội bộ; transport có bảo mật; nộp hồ sơ; duyệt và từ chối |
| B. Frontend | 5–6 | Trang nộp hồ sơ và thẻ ở trang tài khoản; trang duyệt nhà xe của Admin |
| C. Hoàn tất | 7 | README, biến môi trường, kiểm tra end-to-end |

**Phụ thuộc:** `1` độc lập; `2 → 3 → 4`; `1, 4 → 7`; `3 → 5`; `4 → 6`.

---

## Phần A – Backend

### Task 1: identity – API nội bộ cấp vai trò

**Files:**
- Create: `base-backend/services/identity-service/src/main/java/com/transportation/identity/common/web/InternalTokenFilter.java` (sao chép từ booking, property `identity.internal.transport-token`, lỗi khởi động nhắc `IDENTITY_INTERNAL_TOKEN`)
- Create: `.../identity/user/api/InternalUserRoleController.java`, `.../identity/user/api/GrantRoleRequest.java`
- Modify: `.../identity/common/web/SecurityConfig.java` (`permitAll` cho `/internal/**`, vì filter đã kiểm tra token), `.../identity/common/error/ErrorCodes.java` (thêm `ROLE_NOT_GRANTABLE`, `USER_NOT_FOUND`), `src/main/resources/application.yml` (`identity.internal.transport-token: ${IDENTITY_INTERNAL_TOKEN:}`), `src/test/resources/application-test.yml` (`identity.internal.transport-token: test-identity-token`)
- Test: `.../identity/user/InternalRoleGrantTest.java`

**Interfaces:**
- Produces: `POST /internal/users/{userId}/roles`, header `X-Internal-Token`, body `GrantRoleRequest(@NotBlank String role)` → `204`. Vai trò hợp lệ duy nhất là `provider`, so sánh không phân biệt hoa thường. Dùng lại `User.grantRole(Role, Instant)`.

- [ ] **Step 1: Viết test thất bại** `InternalRoleGrantTest`:
  - `grantsProviderRoleIdempotently`: đăng ký user qua `/api/auth/register`, gọi endpoint hai lần → đều `204`; bảng `user_roles` có đúng một dòng `PROVIDER`; đăng nhập lại → `$.user.roles` chứa `provider`.
  - `missingOrWrongTokenGets401`: không header và header `wrong` → `401`, `$.code` = `UNAUTHORIZED`, không thêm vai trò.
  - `onlyProviderCanBeGranted`: `{"role":"admin"}` → `422`, `$.code` = `ROLE_NOT_GRANTABLE`.
  - `unknownUserGets404`: UUID ngẫu nhiên → `404`, `$.code` = `USER_NOT_FOUND`.
  - `encodedPathCannotSkipToken`: `POST /%69nternal/users/{id}/roles` không token → không phải `204` (`401` hoặc `404`).
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/identity-service test -Dtest=InternalRoleGrantTest` → FAIL.
- [ ] **Step 3: Implement** controller `@Transactional` qua service/repository hiện có (`UserRepository.findById` → `grantRole(Role.PROVIDER, clock.instant())` → `save` khi có thay đổi).
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/identity-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** `feat(identity): add internal API to grant the provider role`

### Task 2: transport – Xác thực JWT, giữ tìm chuyến công khai

**Files:**
- Modify: `base-backend/services/transport-service/pom.xml` (3 starter ở Global Constraints)
- Create: `.../transport/common/web/{SecurityConfig, JwtDecoderConfig, TransportJwtProperties, ProblemDetailsSecurityHandler}.java` (sao chép ride)
- Modify: `src/main/resources/application.yml` (`transport.security.jwt.jwk-set-uri: ${IDENTITY_JWKS_URI:http://localhost:8081/api/auth/jwks}`, `transport.security.jwt.issuer: transportation-platform-identity`), `TransportServiceApplication` (thêm `@ConfigurationPropertiesScan`)
- Create (test): `.../transport/support/{TestJwtConfig, TestTokens}.java` (sao chép ride, dùng `com.transportation.transport.FixedClockConfig.NOW`), `.../transport/common/web/SecurityTest.java`

**Interfaces:**
- Produces: `permitAll` cho `GET /api/trips/search`, `GET /api/trips/*`, `GET /api/stops/**`, `/actuator/health/**`; mọi request khác cần token. Claim `roles` → `ROLE_<UPPERCASE>`. Có `@EnableMethodSecurity`. 401/403 trả Problem Details với `code` `UNAUTHORIZED`/`FORBIDDEN`. Test gửi token thì import `TestJwtConfig` + `FixedClockConfig` và dùng `TestTokens.bearer(UUID, String... roles)`.

- [ ] **Step 1: Viết test thất bại** `SecurityTest`:
  - `publicSearchEndpointsNeedNoToken`: ẩn danh gọi `/api/trips/search?from=x&to=y&date=2026-12-20` và `/api/stops/suggestions?q=ha` → không phải `401`/`403`; ẩn danh gọi `GET /api/trips/{uuid ngẫu nhiên}` → `404` `TRIP_NOT_FOUND`.
  - `otherEndpointsNeedToken`: ẩn danh gọi `GET /api/providers/me/application` → `401`, `$.code` = `UNAUTHORIZED`, `$.requestId` có giá trị.
  - `expiredOrForeignIssuerTokenGets401`: token hết hạn (`TestTokens.issue(id, NOW.minusSeconds(1), ISSUER, "customer")`) và token có issuer `evil` → `401`.
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test -Dtest=SecurityTest` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/transport-service verify` → `BUILD SUCCESS`, các test tìm chuyến cũ vẫn pass.
- [ ] **Step 5: Commit** `feat(transport): validate identity access tokens; keep trip search public`

### Task 3: transport – Nộp và xem hồ sơ nhà xe

**Files:**
- Create: `.../transport/src/main/resources/db/migration/V3__provider_application.sql` (P1)
- Create: `.../transport/provider/domain/{Provider, ProviderStatus, ProviderApplicationService}.java`, `.../transport/provider/infra/{ProviderRepository, ProviderStaffQueries}.java`, `.../transport/provider/api/{ProviderMeController, SubmitProviderApplicationRequest, ProviderApplicationResponse}.java`, `.../transport/provider/ProviderErrorCodes.java`
- Test: `.../transport/provider/ProviderApplicationTest.java`

**Interfaces:**
- Consumes: Task 2 (`TestTokens`, `TestJwtConfig`, bảo mật).
- Produces:
  - `Provider` (JPA, `@Version long version`). Các getter khớp cột ở P1, thêm `getApplicantUserId()`.
  - `ProviderStatus { PENDING, APPROVED, REJECTED, SUSPENDED }`.
  - `SubmitProviderApplicationRequest(@NotBlank @Size(max=150) String name, @NotBlank @Pattern(regexp="^\\d{10}(-\\d{3})?$") String taxCode, @NotBlank @Size(max=255) String address, @NotBlank @Pattern(regexp="^0\\d{9,10}$") String phone, @NotBlank @Email @Size(max=254) String email)`. Service trim chuỗi trước khi lưu.
  - `ProviderApplicationResponse(UUID providerId, String name, String taxCode, String address, String phone, String email, ProviderStatus status, String rejectionReason, Instant submittedAt, Instant reviewedAt, long version)` với `static from(Provider)`.
  - `ProviderApplicationService.mine(UUID userId): Provider` (không có → `404 PROVIDER_APPLICATION_NOT_FOUND`); `ProviderApplicationService.submit(UUID userId, SubmitProviderApplicationRequest): Submission(Provider provider, boolean created)` theo P2, P3.
  - `ProviderStaffQueries.isStaffOfAnyProvider(UUID userId): boolean`.
  - `GET /api/providers/me/application` → `200`; `PUT /api/providers/me/application` → `201` lần đầu, `200` các lần sau.
  - Mã lỗi trong `ProviderErrorCodes`: `PROVIDER_APPLICATION_NOT_FOUND`, `PROVIDER_APPLICATION_LOCKED`, `TAX_CODE_ALREADY_REGISTERED`, `ALREADY_PROVIDER_STAFF`; Task 4 thêm `PROVIDER_NOT_FOUND`, `PROVIDER_NOT_PENDING`, `PROVIDER_APPLICATION_CHANGED`, `IDENTITY_UNAVAILABLE`.

- [ ] **Step 1: Viết test thất bại** `ProviderApplicationTest` (import `TestcontainersConfiguration`, `FixedClockConfig`, `TestJwtConfig`):
  - `noApplicationReturns404`: `$.code` = `PROVIDER_APPLICATION_NOT_FOUND`.
  - `firstSubmissionCreatesPendingApplication`: token chỉ có `customer`, nộp `{"name":" Nhà xe Hoàng Long ","taxCode":"0101234567","address":"Số 1 Giải Phóng, Hà Nội","phone":"0912345678","email":"lienhe@hoanglong.vn"}` → `201`, `$.status` = `PENDING`, `$.name` = `Nhà xe Hoàng Long`, `$.submittedAt` = `FixedClockConfig.NOW`; GET trả cùng dữ liệu; DB `applicant_user_id` = sub.
  - `taxCodeOfAnotherProviderIsRejected`: user A nộp `0101234567`, user B nộp cùng mã → `409` `TAX_CODE_ALREADY_REGISTERED`.
  - `resubmittingOwnTaxCodeIsAllowed`: A nộp lại với tên khác, cùng mã → `200`, `$.version` lớn hơn lần trước.
  - `resubmissionAfterRejectionReturnsToPending`: đặt `status='REJECTED', rejection_reason='Thiếu giấy phép'` bằng SQL rồi nộp lại → `PENDING`, `$.rejectionReason` null.
  - `approvedApplicationIsLocked`: đặt `APPROVED` bằng SQL, PUT → `409` `PROVIDER_APPLICATION_LOCKED`.
  - `existingStaffCannotApply`: chèn `provider_staff` cho user bằng `CatalogFixtures` rồi PUT → `409` `ALREADY_PROVIDER_STAFF`.
  - `invalidInputReturns422`: `taxCode` `"123"`, `phone` `"abc"`, `email` `"x"`, `name` `""` → `422` với `field` tương ứng.
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test -Dtest=ProviderApplicationTest` → FAIL.
- [ ] **Step 3: Implement.** Bắt `DataIntegrityViolationException` khi `saveAndFlush` để trả `TAX_CODE_ALREADY_REGISTERED`, cho trường hợp hai người nộp cùng lúc. Bắt `ObjectOptimisticLockingFailureException` để trả `PROVIDER_APPLICATION_LOCKED` (admin vừa duyệt trong lúc đó), theo mẫu `DriverProfileService.submit`.
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/transport-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** `feat(transport): let a signed-in user submit a provider application`

### Task 4: transport – Admin duyệt hoặc từ chối hồ sơ

**Files:**
- Create: `.../transport/provider/domain/ProviderReviewService.java`, `.../transport/provider/infra/IdentityRoleClient.java`, `.../transport/provider/api/{ProviderAdminController, AdminProviderSummary, ApproveProviderRequest, RejectProviderRequest}.java`
- Modify: `ProviderRepository` (`changeStatus`), `ProviderStaffQueries` (`addManager`, `ensureDefaultCancellationPolicy`), `ProviderErrorCodes`, `application.yml` (`transport.identity.base-url: ${IDENTITY_SERVICE_URL:http://localhost:8081}`, `transport.identity.internal-token: ${IDENTITY_INTERNAL_TOKEN:}`, `transport.identity.timeout: 5s`), `src/test/resources/application-test.yml` (`transport.identity.internal-token: test-identity-token`)
- Test: `.../transport/provider/ProviderReviewTest.java`; Modify `.../transport/trip/TripOpeningServiceTest.java`

**Interfaces:**
- Consumes: Task 3 (`Provider`, `ProviderApplicationResponse`, `ProviderStaffQueries`), Task 1 (hợp đồng HTTP).
- Produces:
  - `ProviderRepository.changeStatus(UUID id, long expectedVersion, ProviderStatus to, String reason, Instant at, UUID by): int`. Đây là `@Modifying` JPQL, chỉ cập nhật khi `status = PENDING and version = :expectedVersion`, và tăng `version`.
  - `IdentityRoleClient.grantProvider(UUID userId): void`. `RestClient` theo mẫu `BookingInventoryClient` (header `X-Internal-Token`, chuyển tiếp `X-Request-Id`, timeout kết nối 1s). Nếu token trống thì lỗi khi khởi động, thông báo nhắc `IDENTITY_INTERNAL_TOKEN`. Lỗi mạng hoặc 5xx → `ApiException(503, IDENTITY_UNAVAILABLE)`. Lỗi 4xx → `IllegalStateException` (lỗi lập trình).
  - `ProviderReviewService.list(ProviderStatus status, int page, int size): Page<Provider>`, sắp `submittedAt` tăng dần (null xếp cuối) rồi `name`. `get(UUID)`: không có → `404 PROVIDER_NOT_FOUND`. `approve(UUID providerId, long expectedVersion, UUID adminId): Provider` theo P4, P5. `reject(UUID providerId, long expectedVersion, UUID adminId, String reason): Provider`.
  - `ProviderStaffQueries.addManager(UUID providerId, UUID userId)` (`ON CONFLICT DO NOTHING`); `ensureDefaultCancellationPolicy(UUID providerId, Instant now)` (`ON CONFLICT (provider_id) DO NOTHING`).
  - Endpoint, tất cả `@PreAuthorize("hasRole('ADMIN')")`: `GET /api/providers` → `PageResponse<AdminProviderSummary(UUID providerId, String name, String taxCode, String phone, ProviderStatus status, Instant submittedAt)>`; `GET /api/providers/{providerId}` → `ProviderApplicationResponse`; `POST .../approve` với body `ApproveProviderRequest(@NotNull Long expectedVersion)`; `POST .../reject` với body `RejectProviderRequest(@NotBlank @Size(max=500) String reason, @NotNull Long expectedVersion)`. Cả hai trả `ProviderApplicationResponse`.

- [ ] **Step 1: Viết test thất bại** `ProviderReviewTest`. Dùng `StubBooking` làm identity giả, `@DynamicPropertySource` trỏ `transport.identity.base-url` vào stub. Handler `/internal/users/` trả `204`, ghi lại request.
  - `adminListsPendingOldestFirst`: 3 hồ sơ nộp ở 3 thời điểm (đặt `submitted_at` bằng SQL) → `$.content[0]` là hồ sơ sớm nhất; `size=101` → `422`.
  - `approveMakesApplicantManagerGrantsRoleAndCreatesPolicy`: `200`, `$.status` = `APPROVED`, `$.reviewedAt` = `NOW`. DB có `reviewed_by` = admin, một dòng `provider_staff` `MANAGER` của người nộp, một dòng `cancellation_policy` với hai mốc của P5. Stub nhận `POST /internal/users/{applicant}/roles`, body chứa `"provider"`, header `x-internal-token` = `test-identity-token`.
  - `rejectRequiresReason`: body thiếu `reason` → `422` `field` `reason`; có lý do → `$.status` = `REJECTED`, `$.rejectionReason` đúng chuỗi đã gửi, stub không nhận request nào.
  - `staleVersionIsRejected`: duyệt với `expectedVersion` = version hiện tại − 1 → `409` `PROVIDER_APPLICATION_CHANGED`, vẫn `PENDING`.
  - `reviewingTwiceReturns409`: duyệt rồi từ chối → `409` `PROVIDER_NOT_PENDING`.
  - `concurrentApproveAndRejectOnlyOneWins`: hai luồng (`CountDownLatch`) duyệt và từ chối cùng một version → đúng một `200`; `provider_staff` có tối đa 1 dòng.
  - `identityDownKeepsApplicationPending`: `stub.down(true)` → `503` `IDENTITY_UNAVAILABLE`; DB vẫn `PENDING`, không có `provider_staff`, không có `cancellation_policy`. Bật stub lại, duyệt lần nữa với cùng version → `200`.
  - `nonAdminGets403`: token `customer` và `provider` gọi `GET /api/providers` → `403` `FORBIDDEN`.
  - `unknownProviderGets404`.
  - Thêm vào `TripOpeningServiceTest`: `rejectedProviderCannotOpen`, dùng `CatalogFixtures.create("REJECTED", true)` → `409` `TRIP_NOT_OPENABLE` (dùng chung kiểm tra `APPROVED` hiện có).
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test -Dtest=ProviderReviewTest+TripOpeningServiceTest` → FAIL.
- [ ] **Step 3: Implement.** Thứ tự trong `approve` (`@Transactional`) theo P5. Gọi identity sau khi cập nhật có điều kiện thành công, để thao tác thua không cấp vai trò.
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/transport-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** `feat(transport): let admins approve or reject provider applications`

---

## Phần B – Frontend

### Task 5: frontend – Nộp hồ sơ nhà xe

**Files:**
- Create: `base-frontend/src/areas/customer/providerApplication/{api.ts, types.ts, providerErrors.ts, testData.ts}`, `base-frontend/src/areas/customer/pages/ProviderApplicationPage.tsx`, `ProviderApplicationPage.test.tsx`
- Modify: `base-frontend/src/areas/customer/routes.tsx` (route `provider-application`), `base-frontend/src/areas/customer/pages/CustomerAccountPage.tsx` (`ProviderCard`), `CustomerAccountPage.test.tsx`

**Interfaces:**
- Consumes: Task 3 (`ProviderApplicationResponse`, mã lỗi).
- Produces: `useProviderApplication()` (trả `null` khi gặp `PROVIDER_APPLICATION_NOT_FOUND`, theo mẫu `useDriverProfile`); `useSubmitProviderApplication()`; type `ProviderApplication`, `ProviderApplicationInput`, `ProviderStatus`; `providerErrorMessage(error)`. Thông báo: `TAX_CODE_ALREADY_REGISTERED` → "Mã số thuế này đã được đăng ký.", `PROVIDER_APPLICATION_LOCKED` → "Hồ sơ đã được duyệt, không sửa được.", `ALREADY_PROVIDER_STAFF` → "Tài khoản đã thuộc một nhà xe."

Trang `/provider-application` hiển thị theo trạng thái:
- Chưa đăng nhập: nút "Đăng nhập", `redirectTo=/provider-application`.
- Chưa có hồ sơ: form trống. Nút "Gửi hồ sơ".
- `PENDING`: nhãn "Chờ duyệt" và form (sửa được). Nút "Cập nhật hồ sơ".
- `REJECTED`: Alert đỏ "Hồ sơ bị từ chối: <lý do>" và form. Nút "Gửi lại hồ sơ".
- `APPROVED`: Alert xanh "Nhà xe đã được duyệt." và nút "Vào khu vực Nhà xe" (P8).

`ProviderCard` ở trang tài khoản: có vai trò `provider` thì hiện link "Vào khu vực Nhà xe"; nếu không, hiện mô tả và link "Đăng ký nhà xe" tới `/provider-application`.

- [ ] **Step 1: Viết test thất bại** `ProviderApplicationPage.test.tsx`, dùng `stubAuthServer` với `extra` trả `/providers/me/application`:
  - `shows an empty form when there is no application`, rồi gửi form hợp lệ → request `PUT` có body đúng 5 trường, sau đó hiện "Chờ duyệt".
  - `validates tax code and phone on the client`: MST `123`, điện thoại `abc` → báo lỗi tiếng Việt, không gửi request.
  - `shows the rejection reason and lets the user resubmit`.
  - `maps TAX_CODE_ALREADY_REGISTERED to the tax code field`.
  - `approved application refreshes the session before entering the provider area`: hồ sơ `APPROVED`, user chỉ có `customer`. Bấm nút → có request `POST /auth/refresh`, rồi chuyển tới `/provider`.
  - Thêm vào `CustomerAccountPage.test.tsx`: `shows provider registration link for customers` và `shows provider area link for providers`.
- [ ] **Step 2: Chạy** `npx vitest run src/areas/customer` → FAIL.
- [ ] **Step 3: Implement.** Form dùng Mantine `TextInput`, kiểm tra trên client cùng regex với P2.
- [ ] **Step 4: Chạy** `npm run verify` trong `base-frontend` → pass.
- [ ] **Step 5: Commit** `feat(frontend): let users apply to become a provider`

### Task 6: frontend – Admin duyệt nhà xe

**Files:**
- Create: `base-frontend/src/areas/admin/providers/{api.ts, types.ts, testData.ts}`, `base-frontend/src/areas/admin/pages/{ProviderReviewListPage, ProviderReviewDetailPage}.tsx` cùng file `.test.tsx` tương ứng
- Modify: `base-frontend/src/areas/admin/routes.tsx` (`providers`, `providers/:providerId`), `base-frontend/src/areas/admin/AdminLayout.tsx` (mục "Duyệt nhà xe", icon `IconBuildingStore`)

**Interfaces:**
- Consumes: Task 4 (endpoint admin, `version`, mã lỗi).
- Produces: `useProviderReviews(status)` (infinite query, theo mẫu `useDriverReviews`), `useProviderDetail(id)`, `approveProvider(id, expectedVersion)`, `rejectProvider(id, reason, expectedVersion)`; `STATUS_LABEL` gồm `PENDING` "Chờ duyệt", `APPROVED` "Đã duyệt", `REJECTED` "Bị từ chối", `SUSPENDED` "Tạm ngừng".

Hai trang làm cùng bố cục với `DriverReviewListPage`/`DriverReviewDetailPage`: tab trạng thái; bảng tên, MST, điện thoại, thời điểm nộp; trang chi tiết có đủ 5 trường, nút "Duyệt" và "Từ chối" (modal nhập lý do, bắt buộc). Thông báo theo mã lỗi:
- `PROVIDER_APPLICATION_CHANGED`: "Nhà xe vừa sửa hồ sơ, hãy xem lại." và tải lại chi tiết.
- `PROVIDER_NOT_PENDING`: "Hồ sơ đã được xử lý." và tải lại chi tiết.
- `IDENTITY_UNAVAILABLE`: "Chưa cấp được quyền nhà xe, hãy thử lại."

- [ ] **Step 1: Viết test thất bại**:
  - `ProviderReviewListPage.test.tsx`: `lists pending applications by default`, `switches status tab`.
  - `ProviderReviewDetailPage.test.tsx`: `approve sends the reviewed version`; `reject requires a reason`; `stale version shows a message and reloads`; `identity unavailable keeps the buttons enabled`.
- [ ] **Step 2: Chạy** `npx vitest run src/areas/admin` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy** `npm run verify` → pass.
- [ ] **Step 5: Commit** `feat(frontend): add provider review for admins`

---

## Phần C – Hoàn tất

### Task 7: Tài liệu, biến môi trường, kiểm tra end-to-end

**Files:**
- Modify: `base-backend/.env.example` (`IDENTITY_INTERNAL_TOKEN=change-me`, kèm chú thích), `base-backend/README.md` (bảng biến môi trường: `IDENTITY_INTERNAL_TOKEN` cho identity và transport; `IDENTITY_SERVICE_URL`, `IDENTITY_JWKS_URI` cho transport), `README.md` gốc (mục Bắt đầu nhanh: export thêm biến mới; mục Tính năng: dòng đăng ký và duyệt nhà xe), `docs/coach-booking-design-plan/coach-booking-design.md` (§14: ghi task 15 đã triển khai theo plan này)

- [ ] **Step 1: Chạy toàn bộ backend** `.\mvnw.cmd verify` trong `base-backend` → `BUILD SUCCESS`.
- [ ] **Step 2: Kiểm tra end-to-end** với PostgreSQL (docker compose), identity, transport, gateway, frontend ở profile `local`:
  1. Đăng ký tài khoản mới.
  2. Vào trang tài khoản, chọn "Đăng ký nhà xe", gửi hồ sơ, thấy "Chờ duyệt".
  3. Đăng nhập `admin@demo.local`, vào "Duyệt nhà xe", từ chối kèm lý do.
  4. Người nộp thấy lý do, gửi lại hồ sơ.
  5. Admin duyệt.
  6. Người nộp bấm "Vào khu vực Nhà xe" và vào được `/provider` mà không phải đăng nhập lại.
  7. Ẩn danh vẫn tìm chuyến được.
- [ ] **Step 3: Commit** `docs: document provider onboarding and IDENTITY_INTERNAL_TOKEN`

---

## Đối chiếu với tài liệu thiết kế

| Yêu cầu | Task |
|---|---|
| Nhà xe gửi hồ sơ đăng ký (xlsx 15, §12.4 mục 1) | 3, 5 |
| Admin xem, duyệt hoặc từ chối kèm lý do (xlsx 15) | 4, 6 |
| Người nộp thành `ProviderStaff` `MANAGER` khi được duyệt (§12.4 mục 1) | 4 |
| Transport cấp vai trò `provider` qua API nội bộ của identity, có secret riêng, idempotent (§12.4 mục 2 và 4, ADR-002 §18) | 1, 4 |
| Vai trò có hiệu lực từ lần làm mới token kế tiếp (§12.4 mục 3) | 5 |
| Mỗi nhà xe có chính sách huỷ mặc định để mở bán được (§14) | 4 |
| Chỉ nhà xe đã duyệt mới mở bán chuyến (xlsx 15, §6.1) | 4 (`TripOpeningService` đã kiểm tra; thêm test `REJECTED`) |
| Transport tự xác minh token, không tin vai trò do client gửi (§12.1, ADR-002 §19) | 2 |
