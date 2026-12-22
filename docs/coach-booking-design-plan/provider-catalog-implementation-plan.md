# Provider Catalog Implementation Plan (Sprint 1, ngày 2: task 16 và 17)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nhà xe đã được duyệt tự quản lý danh mục của mình:
- tuyến và thứ tự điểm đón/trả (task 16): thêm, sửa, ngừng dùng;
- xe khách và limousine, hạng ghế kèm tiện ích, sơ đồ ghế tạo từ mẫu có sẵn (task 17).

Nhà xe không xem hay sửa được dữ liệu của nhà xe khác.

**Architecture:**
- `transport-service` thêm API quản lý trên các bảng đã có từ V2 (`route`, `route_stop`, `stop`, `seat_class`, `vehicle_type`, `vehicle_layout`, `seat`, `vehicle`). Migration V5 bổ sung loại xe, biển số chuẩn hoá và các ràng buộc duy nhất.
- Mỗi request xác định nhà xe của người gọi một lần, qua `ProviderStaff` của một nhà xe `APPROVED`. Mọi truy vấn đều lọc theo `providerId` đó, không bao giờ lấy id nhà xe từ client.
- Frontend thêm các trang quản lý vào khu vực Nhà xe (`/provider`).

**Tech Stack:** Java 21, Spring Boot 4.2, Spring Security 7, Spring Data JPA và `JdbcTemplate`, Flyway, PostgreSQL 19, Testcontainers 2. Frontend: React 19, TypeScript, Mantine 9, TanStack Query, React Router, Vitest.

**Spec:**
- `docs/product/task-de-tai-transportation-platform.xlsx`, dòng STT 16 và 17.
- `docs/coach-booking-design-plan/coach-booking-design.md`: §5.1 (`Stop`, `Route`, `RouteStop`, `VehicleType`, `Vehicle`, `VehicleLayout`, `Seat`, `SeatClass`), §7.1 (khoá cấu hình bán sau khi mở bán), §11.1 (`/api/routes/**`, `/api/vehicles/**`, `/api/providers/**`), §12.2 (nhà xe chỉ thao tác dữ liệu của mình qua `ProviderStaff`).
- `docs/architecture/decisions/ADR-002-transport-and-booking-service-boundaries.md`: §4.3 và §12 (không đổi xe, sơ đồ ghế, điểm đón/trả của chuyến đã mở bán).
- Nền đã có: `docs/coach-booking-design-plan/provider-onboarding-implementation-plan.md` (bảo mật của transport, `ProviderStaff`, `TestTokens`).

## Quyết định bổ sung (designer call)

| # | Quyết định |
|---|---|
| C1 | **Quyền truy cập.** API quản lý cần vai trò `provider` **và** một dòng `provider_staff` (`MANAGER` hoặc `STAFF`) của nhà xe `APPROVED`. Thiếu một trong hai điều kiện → `403 PROVIDER_ACCESS_DENIED`. MVP: mỗi người dùng thuộc tối đa một nhà xe, V5 thêm `UNIQUE (user_id)` cho `provider_staff`. Admin không dùng các API này (YAGNI) |
| C2 | **Cách ly dữ liệu.** Mọi truy vấn lọc theo `providerId` của người gọi. Id thuộc nhà xe khác được xử lý **như không tồn tại**: trả `404 <RESOURCE>_NOT_FOUND`, nếu nó nằm trong body thì trả `422`. Không trả 403, để không lộ dữ liệu của nhà xe khác có tồn tại hay không |
| C3 | **Điểm dừng (`stop`) dùng chung** giữa các nhà xe, vì tìm chuyến khớp theo điểm dừng. Nhà xe chọn điểm dừng qua `GET /api/stops/suggestions?query=` (đã có). Nếu chưa có thì tạo bằng `POST /api/stops` (`name` 1–150, `province` 1–100, `address` tối đa 255, không bắt buộc). Hai điểm dừng trùng `name_normalized` và `province` → `409 STOP_ALREADY_EXISTS`, body Problem Details kèm `stopId` của điểm đã có. Nhà xe không sửa hoặc xoá điểm dừng |
| C4 | **Quy tắc danh sách điểm dừng của tuyến.** Client gửi danh sách **theo thứ tự**; server đặt `stopSeq` = 1..n. Điều kiện hợp lệ: từ 2 đến 30 điểm; không trùng `stopId`; `offsetMin` của điểm đầu = 0 và tăng **ngặt** dần; điểm đầu là `pickup`, điểm cuối là `dropoff`; mỗi điểm có ít nhất một trong `pickup` hoặc `dropoff`; `offsetMin` ≤ 4320 (3 ngày). Vi phạm → `422 VALIDATION_ERROR`, `field` dạng `stops[2].offsetMin` hoặc `stops` |
| C5 | **Khoá theo chuyến đang bán** (§7.1, ADR-002 §4.3). Một chuyến được coi là đang bán khi có trạng thái `ON_SALE`, `SALE_CLOSED`, `DEPARTED` hoặc `CANCELLING`. Với tài nguyên có chuyến đang bán thì: không đổi danh sách điểm dừng của tuyến (`409 ROUTE_IN_USE`); không đổi sơ đồ của xe (`409 VEHICLE_IN_USE`); không đổi hạng của ghế trong sơ đồ (`409 SEAT_LAYOUT_IN_USE`). Những thay đổi vẫn được phép: đổi tên tuyến; ngừng hoặc mở lại tuyến và xe; đổi tên và tiện ích của hạng ghế. Chuyến `DRAFT` không chặn gì |
| C6 | **Ngừng dùng.** Tuyến và xe có `status` `ACTIVE`/`INACTIVE`, đổi bằng `PUT .../status`. Không xoá cứng. Tài nguyên `INACTIVE` không gắn được cho chuyến mới (task 18 kiểm tra). Chuyến đã mở bán vẫn bán tiếp như cũ |
| C7 | **Ghi đồng thời vào một tuyến.** Thay danh sách điểm dừng trong một transaction có khoá dòng `route` bằng `SELECT … FOR UPDATE`. Hai người cùng sửa thì chạy tuần tự, người sau ghi đè (last-writer-wins), không có lỗi khoá chính trùng hay deadlock |
| C8 | **Loại xe.** `vehicle_type` thêm `category` (`COACH`, `LIMOUSINE`), mặc định `COACH`; migration chuyển các dòng có tên chứa "limousine" sang `LIMOUSINE`. `category` phục vụ bộ lọc loại xe ở task 19. Tên loại xe 1–100 ký tự, duy nhất trong một nhà xe khi không phân biệt hoa thường → `409 VEHICLE_TYPE_NAME_TAKEN` |
| C9 | **Hạng ghế.** `name` 1–50 ký tự, duy nhất trong một nhà xe khi không phân biệt hoa thường → `409 SEAT_CLASS_NAME_TAKEN`. `amenities` là mảng chuỗi (tối đa 10 mục, mỗi mục 1–40 ký tự), lưu thành một chuỗi nối bằng `", "` trong cột `varchar(500)` có sẵn, để trang chi tiết chuyến hiện tại vẫn đọc được. Hạng ghế không xoá được |
| C10 | **Mẫu sơ đồ ghế**, viết trong code, mỗi mẫu là một lưới đều:
| | • `LIMOUSINE_9`: "Limousine 9 chỗ", 1 tầng × 3 hàng × 3 cột, mã ghế `L01`–`L09` |
| | • `SEATER_28`: "Ghế ngồi 28 chỗ", 1 tầng × 7 hàng × 4 cột, mã `S01`–`S28` |
| | • `SLEEPER_36`: "Giường nằm 2 tầng 36 chỗ", 2 tầng × 6 hàng × 3 cột, mã `A01`–`A18` (tầng 1) và `B01`–`B18` (tầng 2) |
| | Số thứ tự trong mã = `(row − 1) × cols + col`, viết 2 chữ số. Tạo sơ đồ: `name` 1–100, `templateCode`, `defaultSeatClassId`, và tuỳ chọn `deckSeatClassIds` (map tầng → hạng ghế, ví dụ `{"2": "<id>"}`). Hạng ghế không thuộc nhà xe → `422 SEAT_CLASS_NOT_FOUND`. Đổi hạng từng ghế: `PUT .../seat-classes` với `assignments: [{seatCode, seatClassId}]`; mã ghế không có trong sơ đồ → `422 SEAT_NOT_FOUND` |
| C11 | **Biển số xe.** V5 thêm `plate_normalized` (`UNIQUE`, toàn hệ thống); backfill bằng cách viết hoa và bỏ khoảng trắng, `.`, `-`. Quy tắc chuẩn hoá giống `PlateNumbers` của ride-service: sau chuẩn hoá phải khớp `^[0-9]{2}[A-Z]{1,2}[0-9]{4,6}$`. Lưu cả bản gốc (đã trim) ở `plate` để hiển thị. Trùng biển số → `409 PLATE_ALREADY_REGISTERED`, kể cả khi hai người đăng ký cùng lúc (bắt vi phạm unique) |
| C12 | **Đường dẫn.** Theo §11.1 và route sẵn có của gateway (`/api/routes/**`, `/api/vehicles/**`, `/api/providers/**`, `/api/stops/**`):
| | • `/api/routes`, `/api/routes/{routeId}`, `/api/routes/{routeId}/status` |
| | • `/api/vehicles`, `/api/vehicles/{vehicleId}`, `/api/vehicles/{vehicleId}/status` |
| | • `POST /api/stops` |
| | • `/api/providers/me/seat-classes[/{id}]` |
| | • `/api/providers/me/vehicle-types[/{id}]` |
| | • `/api/providers/me/seat-layout-templates` |
| | • `/api/providers/me/seat-layouts[/{id}]`, `/api/providers/me/seat-layouts/{id}/seat-classes` |
| | Danh sách trả mảng thường, không phân trang: một nhà xe có ít tài nguyên. Phân trang để sau nếu cần (YAGNI) |

## Global Constraints

- Mã backend trong `base-backend/`, Maven chạy bằng `.\mvnw.cmd`. Frontend trong `base-frontend/`, cổng chất lượng là `npm run verify`.
- **Không thêm dependency** nào ở cả backend lẫn frontend.
- Package theo feature: `com.transportation.transport.<feature>.{api,domain,infra}`. Feature mới: `provideraccess` (xác định nhà xe của người gọi), `route` (tuyến), `fleet` (hạng ghế, loại xe, sơ đồ ghế, xe). `catalog` giữ phần điểm dừng.
- ID là UUID sinh trong ứng dụng; thời điểm là `Instant`/`timestamptz` UTC; JSON camelCase; enum viết hoa. Lỗi theo Problem Details, có `code`, `requestId`, `errors[].field`. `detail` viết tiếng Anh; frontend hiển thị tiếng Việt theo `code`.
- Thời gian lấy từ bean `Clock`. Người dùng luôn lấy từ `sub` của token; `providerId` luôn suy ra ở server.
- Không sửa V2–V4 (đã chạy trên DB local); thay đổi schema đi vào `V5__provider_catalog.sql`. Seed `R__local_demo_catalog.sql` được sửa cho khớp V5.
- Mỗi task kết thúc bằng commit theo đường dẫn cụ thể, dùng `git commit -- <paths>` (người dùng có thay đổi staged không liên quan). Message kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push khi chưa được đồng ý.

## Review Focus

1. **Nhà xe B dùng id của nhà xe A.** Mọi thao tác GET, PUT, đổi trạng thái tuyến/xe/sơ đồ/hạng ghế của A → `404`. Nếu id của A nằm trong body (`stopId` thì hợp lệ vì điểm dừng dùng chung; còn `vehicleTypeId`, `layoutId`, `seatClassId` của A) → `422`. Danh sách của B không chứa gì của A. *(Task 2, 3, 4: các test `otherProvider…`)*
2. **Sửa tuyến hoặc xe đang có chuyến mở bán.** Đổi điểm dừng → `409 ROUTE_IN_USE`; đổi sơ đồ xe → `409 VEHICLE_IN_USE`; đổi hạng ghế → `409 SEAT_LAYOUT_IN_USE`. Nhưng đổi tên tuyến hoặc ngừng dùng vẫn được, và tìm chuyến trả kết quả như cũ. *(Task 2, 3, 4)*
3. **Danh sách điểm dừng sai thứ tự hoặc thời gian.** `offsetMin` giảm hoặc bằng nhau, điểm đầu không đón khách, trùng điểm dừng, chỉ có 1 điểm → `422` chỉ đúng phần tử lỗi, không ghi gì vào DB. *(Task 2: `invalidStopListsAreRejected`)*
4. **Hai người cùng thay danh sách điểm dừng của một tuyến**, hoặc cùng đăng ký một biển số viết khác nhau (`29b-123.45` và `29B 12345`). Không có lỗi 500; kết quả là một danh sách điểm dừng hợp lệ; biển số chỉ một người được. *(Task 2: `concurrentStopReplacementsLeaveOneValidList`; Task 4: `samePlateWrittenDifferentlyIsRejected`)*
5. **Người có vai trò `provider` nhưng nhà xe chưa duyệt hoặc đang tạm ngừng, hoặc không có dòng `provider_staff`.** Mọi API quản lý → `403 PROVIDER_ACCESS_DENIED`; khách ẩn danh → `401`; khách `customer` → `403`. *(Task 1: `ProviderAccessTest`)*

---

## Tổng quan

| Phần | Task | Kết quả |
|---|---|---|
| A. Backend | 1–4 | Xác định nhà xe của người gọi, V5, tạo điểm dừng; tuyến; hạng ghế, loại xe, sơ đồ ghế; xe |
| B. Frontend | 5–6 | Trang tuyến; trang đội xe (hạng ghế, loại xe, sơ đồ, xe) |
| C. Hoàn tất | 7 | Tài liệu, chạy toàn bộ test, kiểm tra end-to-end |

**Phụ thuộc:** `1 → 2`, `1 → 3 → 4`; `2 → 5`; `3, 4 → 6`; tất cả `→ 7`.

---

## Phần A – Backend

Đường dẫn viết tắt: `T` = `base-backend/services/transport-service/src/main/java/com/transportation/transport`; `TT` = `.../src/test/java/com/transportation/transport`.

### Task 1: Xác định nhà xe của người gọi, migration V5, tạo điểm dừng

**Files:**
- Create: `src/main/resources/db/migration/V5__provider_catalog.sql`
- Create: `T/provideraccess/CurrentProvider.java`, `T/provideraccess/ProviderAccess.java`, `T/provideraccess/ProviderAccessErrorCodes.java`
- Create: `T/catalog/api/StopAdminController.java`, `T/catalog/api/CreateStopRequest.java`, `T/catalog/domain/StopService.java`; Modify: `T/catalog/infra/StopQueries.java`
- Modify: `src/main/resources/db/seed/R__local_demo_catalog.sql` (thêm `category` cho `vehicle_type`, `plate_normalized` cho `vehicle`), `TT/support/CatalogFixtures.java` (thêm `plate_normalized` và `category`)
- Test: `TT/provideraccess/ProviderAccessTest.java`, `TT/catalog/StopCreationTest.java`, `TT/support/ProviderFixtures.java`, `TT/support/ProviderProbeController.java` (`@RestController` chỉ có trong test, import bằng `@Import`, có `@PreAuthorize("hasRole('PROVIDER')")`)

**Interfaces:**
- Produces:
  - V5:
    - `vehicle_type.category varchar(20) NOT NULL DEFAULT 'COACH' CHECK (IN ('COACH','LIMOUSINE'))`, và `UPDATE … SET category='LIMOUSINE' WHERE name ILIKE '%limousine%'`.
    - `vehicle.plate_normalized varchar(15)`: backfill `upper(regexp_replace(plate, '[\s.\-]', '', 'g'))`, rồi `SET NOT NULL` và `UNIQUE`.
    - `UNIQUE (user_id)` cho `provider_staff`.
    - Unique index `seat_class (provider_id, lower(name))` và `vehicle_type (provider_id, lower(name))`.
    - Unique index `stop (name_normalized, coalesce(province, ''))`.
  - `record CurrentProvider(UUID providerId, UUID userId, String position)`.
  - `ProviderAccess.require(Jwt jwt): CurrentProvider`: đọc `provider_staff` join `provider` với `status = 'APPROVED'` cho `sub`; không có → `ApiException(403, PROVIDER_ACCESS_DENIED)`. Controller của Task 2–4 gọi hàm này ở đầu mỗi handler, kèm `@PreAuthorize("hasRole('PROVIDER')")` ở cấp class.
  - `POST /api/stops`, body `CreateStopRequest(@NotBlank @Size(max=150) name, @NotBlank @Size(max=100) province, @Size(max=255) address)` → `201 StopSuggestion` (record có sẵn: `stopId, name, province`). Lưu `name_normalized = TextNormalizer.normalize(name)`. Trùng → `409 STOP_ALREADY_EXISTS`, Problem Details có thuộc tính `stopId`.
  - `ProviderFixtures` (test support): `approvedProvider(JdbcTemplate) → Fixture(providerId, userId, bearer)`, trong đó `bearer` = `TestTokens.bearer(userId, "provider")`; có thêm biến thể `withStatus(String providerStatus)`.

- [ ] **Step 1: Viết test thất bại**
  - `ProviderAccessTest` gọi `GET /test/provider-probe` của `ProviderProbeController`. Controller này chỉ có trong test, gọi `ProviderAccess.require` rồi trả `providerId`:
    - `approvedStaffGetsTheirProvider`: trả đúng `providerId`.
    - `pendingOrSuspendedProviderIsDenied`: `403`, `code` = `PROVIDER_ACCESS_DENIED`.
    - `providerRoleWithoutStaffRowIsDenied`: `403 PROVIDER_ACCESS_DENIED`.
    - `customerGets403AndAnonymousGets401`.
  - `StopCreationTest`:
    - `providerCreatesStop`: `201`, `name_normalized` đúng theo `TextNormalizer`, gợi ý `GET /api/stops/suggestions?query=<tên>` tìm thấy điểm mới.
    - `duplicateNameInSameProvinceIsRejected`: tên viết khác dấu hoặc hoa thường, cùng tỉnh → `409 STOP_ALREADY_EXISTS`, có `$.stopId`.
    - `sameNameInAnotherProvinceIsAllowed`.
    - `invalidInputReturns422`: `name` rỗng, `province` dài 101 ký tự.
    - `customerCannotCreateStop`: `403`.
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test '-Dtest=ProviderAccessTest,StopCreationTest'` → FAIL.
- [ ] **Step 3: Implement.** Bắt vi phạm unique index của `stop` → `STOP_ALREADY_EXISTS`, đọc lại `stopId` của điểm đã có.
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/transport-service verify` → `BUILD SUCCESS`. `DemoTripGeneratorTest` (chạy cùng seed local) phải pass, chứng tỏ seed khớp V5.
- [ ] **Step 5: Commit** `feat(transport): resolve the caller's provider and let providers add stops`

### Task 2: Tuyến và điểm đón/trả (task 16)

**Files:**
- Create: `T/route/domain/{Route.java, RouteStatus.java, RouteStopInput.java, RouteService.java, RouteStopRules.java}`, `T/route/infra/{RouteRepository.java, RouteStopQueries.java}`, `T/route/api/{RouteController.java, RouteRequest.java, RouteStopRequest.java, RouteStatusRequest.java, RouteResponse.java, RouteSummary.java}`, `T/route/RouteErrorCodes.java`
- Create: `T/common/trip/OpenTripQueries.java`
- Test: `TT/route/RouteStopRulesTest.java`, `TT/route/RouteManagementTest.java`

**Interfaces:**
- Consumes: Task 1 (`ProviderAccess.require`, `CurrentProvider`, `ProviderFixtures`).
- Produces:
  - `OpenTripQueries`, dùng chung với Task 3–4. Tập trạng thái theo C5 là hằng số `IN_SALE_STATUSES` trong lớp. Ba hàm: `routeHasOpenTrips(UUID routeId): boolean`, `vehicleHasOpenTrips(UUID vehicleId): boolean`, `layoutHasOpenTrips(UUID layoutId): boolean` (qua `vehicle.layout_id`).
  - `RouteStopRules.validate(List<RouteStopInput> stops): List<ValidationError>`. Đây là hàm thuần, kiểm theo C4, `field` có dạng `stops`, `stops[i].offsetMin`, `stops[i].stopId`, `stops[0].pickup`, `stops[n-1].dropoff`.
  - `RouteRequest(@NotBlank @Size(max=150) String name, @NotNull @Size(min=2, max=30) List<@Valid RouteStopRequest> stops)`; `RouteStopRequest(@NotNull UUID stopId, @NotNull @Min(0) @Max(4320) Integer offsetMin, boolean pickup, boolean dropoff)`.
  - `RouteResponse(UUID routeId, String name, RouteStatus status, boolean inUse, List<Stop> stops)`, với `Stop(UUID stopId, String name, String province, int stopSeq, int offsetMin, boolean pickup, boolean dropoff)`.
  - `RouteSummary(UUID routeId, String name, RouteStatus status, int stopCount, String firstStopName, String lastStopName)`.
  - Endpoint:
    - `GET /api/routes?status=` → `List<RouteSummary>`, sắp theo tên.
    - `POST /api/routes` → `201 RouteResponse`.
    - `GET /api/routes/{id}` → `RouteResponse`.
    - `PUT /api/routes/{id}` thay cả tên và danh sách điểm dừng → `200`. Nếu danh sách điểm dừng (so cả thứ tự, offset, pickup, dropoff) khác bản đang lưu và `routeHasOpenTrips` → `409 ROUTE_IN_USE`; chỉ đổi tên thì luôn được.
    - `PUT /api/routes/{id}/status`, body `RouteStatusRequest(@NotNull RouteStatus status)` → `200`.
  - `stopId` không tồn tại → `422 STOP_NOT_FOUND`, `field` = `stops[i].stopId`.
  - Mã lỗi: `ROUTE_NOT_FOUND` (404), `ROUTE_IN_USE` (409), `STOP_NOT_FOUND` (422).

- [ ] **Step 1: Viết test thất bại**
  - `RouteStopRulesTest` (unit, tham số hoá):
    - danh sách hợp lệ 3 điểm (0/pickup, 60/cả hai, 150/dropoff) → không lỗi;
    - 1 điểm → lỗi `stops`;
    - trùng `stopId` → lỗi `stops[1].stopId`;
    - điểm đầu `offsetMin` = 10 → `stops[0].offsetMin`;
    - offset `[0, 60, 60]` → `stops[2].offsetMin`;
    - điểm đầu không pickup → `stops[0].pickup`;
    - điểm cuối không dropoff → `stops[2].dropoff`;
    - điểm giữa không đón không trả → `stops[1]`.
  - `RouteManagementTest`:
    - `providerCreatesAndReadsRoute`: tạo tuyến 3 điểm, `GET` trả đúng thứ tự và `stopSeq` 1..3, `inUse` = false; `GET /api/routes` có tuyến đó, kèm tên điểm đầu và điểm cuối.
    - `reorderingStopsReplacesTheList`: `PUT` đảo thứ tự (với offset hợp lệ mới) → DB `route_stop` có đúng 3 dòng theo thứ tự mới.
    - `invalidStopListsAreRejected`: offset giảm → `422`, `field` = `stops[1].offsetMin`; DB không đổi.
    - `unknownStopIsRejected`: `422 STOP_NOT_FOUND`.
    - `routeWithTripOnSaleKeepsItsStops`: tạo `trip` `ON_SALE` bằng SQL. `PUT` đổi điểm dừng → `409 ROUTE_IN_USE`; `PUT` chỉ đổi tên → `200`; `PUT .../status` `INACTIVE` → `200`.
    - `draftTripDoesNotLockTheRoute`: chỉ có trip `DRAFT` → đổi điểm dừng được.
    - `otherProviderCannotSeeOrChangeRoute`: nhà xe B gọi `GET`, `PUT`, `PUT status` trên tuyến của A → `404 ROUTE_NOT_FOUND`; `GET /api/routes` của B không chứa tuyến của A.
    - `concurrentStopReplacementsLeaveOneValidList`: hai luồng `PUT` hai danh sách khác nhau cùng lúc → cả hai `200`; DB có đúng một danh sách, trùng với một trong hai.
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test '-Dtest=RouteStopRulesTest,RouteManagementTest'` → FAIL.
- [ ] **Step 3: Implement.** `RouteService.update` làm trong `@Transactional`: khoá dòng `route` (`RouteRepository.findByIdAndProviderIdForUpdate` với `@Lock(PESSIMISTIC_WRITE)`), so danh sách cũ và mới, rồi xoá và chèn lại `route_stop`.
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/transport-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** `feat(transport): let providers manage routes and their stop order`

### Task 3: Hạng ghế, loại xe, sơ đồ ghế từ mẫu (task 17, phần 1)

**Files:**
- Create: `T/fleet/domain/{SeatClass.java, SeatClassService.java, VehicleType.java, VehicleCategory.java, VehicleTypeService.java, SeatLayoutTemplate.java, SeatLayoutService.java}`, `T/fleet/infra/{SeatClassRepository.java, VehicleTypeRepository.java, SeatLayoutQueries.java}`, `T/fleet/api/{SeatClassController.java, SeatClassRequest.java, SeatClassResponse.java, VehicleTypeController.java, VehicleTypeRequest.java, VehicleTypeResponse.java, SeatLayoutController.java, CreateSeatLayoutRequest.java, SeatAssignmentsRequest.java, SeatLayoutResponse.java, SeatLayoutSummary.java, SeatLayoutTemplateResponse.java}`, `T/fleet/FleetErrorCodes.java`
- Test: `TT/fleet/SeatLayoutTemplateTest.java`, `TT/fleet/SeatClassAndVehicleTypeTest.java`, `TT/fleet/SeatLayoutTest.java`

**Interfaces:**
- Consumes: Task 1; Task 2 `OpenTripQueries.layoutHasOpenTrips`.
- Produces:
  - `enum SeatLayoutTemplate { LIMOUSINE_9, SEATER_28, SLEEPER_36 }`, theo C10. Mỗi mẫu có `displayName()`, `decks()`, `rows()`, `cols()`, `seatCount()` và `seats(): List<TemplateSeat(String seatCode, int deck, int row, int col)>`.
  - `SeatClassRequest(@NotBlank @Size(max=50) String name, @Size(max=10) List<@NotBlank @Size(max=40) String> amenities)`; `SeatClassResponse(UUID seatClassId, String name, List<String> amenities)`. Khi đọc, tách chuỗi lưu trữ theo `", "`.
  - `VehicleTypeRequest(@NotBlank @Size(max=100) String name, @NotNull VehicleCategory category)`; `VehicleTypeResponse(UUID vehicleTypeId, String name, VehicleCategory category)`.
  - `CreateSeatLayoutRequest(@NotBlank @Size(max=100) String name, @NotNull SeatLayoutTemplate templateCode, @NotNull UUID defaultSeatClassId, Map<Integer, UUID> deckSeatClassIds)`.
  - `SeatAssignmentsRequest(@NotEmpty List<@Valid Assignment> assignments)`, với `Assignment(@NotBlank String seatCode, @NotNull UUID seatClassId)`.
  - `SeatLayoutResponse(UUID layoutId, String name, int seatCount, boolean inUse, List<Seat> seats)`, với `Seat(String seatCode, int deck, int rowNo, int colNo, UUID seatClassId, String seatClassName)`; ghế sắp theo `deck, rowNo, colNo`.
  - `SeatLayoutSummary(UUID layoutId, String name, int seatCount, List<String> seatClassNames)`.
  - Endpoint (tất cả dưới `/api/providers/me`):
    - `GET`/`POST /seat-classes`, `PUT /seat-classes/{id}`.
    - `GET`/`POST /vehicle-types`, `PUT /vehicle-types/{id}`.
    - `GET /seat-layout-templates` → `List<SeatLayoutTemplateResponse(code, name, decks, rows, cols, seatCount)>`.
    - `GET`/`POST /seat-layouts`, `GET /seat-layouts/{id}`.
    - `PUT /seat-layouts/{id}/seat-classes` → `SeatLayoutResponse`.
  - Mã lỗi: `SEAT_CLASS_NOT_FOUND` (404 khi ở path, 422 khi ở body), `SEAT_CLASS_NAME_TAKEN` (409), `VEHICLE_TYPE_NOT_FOUND` (404), `VEHICLE_TYPE_NAME_TAKEN` (409), `SEAT_LAYOUT_NOT_FOUND` (404), `SEAT_NOT_FOUND` (422), `SEAT_LAYOUT_IN_USE` (409).

- [ ] **Step 1: Viết test thất bại**
  - `SeatLayoutTemplateTest` (unit):
    - `SLEEPER_36` có 36 ghế; `A01` ở `(1,1,1)`; `A18` ở `(1,6,3)`; `B01` ở `(2,1,1)`.
    - `SEATER_28`: `S05` ở `(1,2,1)`.
    - `LIMOUSINE_9`: mã `L01`–`L09`.
    - Mã ghế trong mỗi mẫu không trùng nhau.
  - `SeatClassAndVehicleTypeTest`:
    - `createListAndUpdateSeatClass`: tiện ích `["Wifi","Nước uống"]` lưu trong DB thành `"Wifi, Nước uống"`, đọc lại ra đúng mảng.
    - `seatClassNameIsUniquePerProviderIgnoringCase`: `"VIP"` rồi `"vip"` → `409`; nhà xe khác tạo `"VIP"` → `201`.
    - `vehicleTypeHasCategory`: `LIMOUSINE` lưu và đọc đúng.
    - `otherProviderCannotUpdate`: `PUT` hạng ghế hoặc loại xe của A từ B → `404`.
    - `tooManyAmenitiesReturns422`: 11 mục.
  - `SeatLayoutTest`:
    - `createFromSleeperTemplateWithDeckClasses`: mặc định là hạng X, tầng 2 là hạng Y → 36 ghế; `A01` thuộc X; `B01` thuộc Y; `seatCount` = 36.
    - `seatClassOfAnotherProviderIsRejected`: `defaultSeatClassId` của A, gọi từ B → `422 SEAT_CLASS_NOT_FOUND`.
    - `reassignSeats`: `L01` sang hạng VIP → `GET` thấy đổi, các ghế khác giữ nguyên.
    - `unknownSeatCodeIsRejected`: `Z99` → `422 SEAT_NOT_FOUND`; không ghế nào bị đổi.
    - `layoutUsedByTripOnSaleIsLocked`: xe dùng sơ đồ, có trip `ON_SALE` (SQL) → `PUT seat-classes` → `409 SEAT_LAYOUT_IN_USE`, và `inUse` = true.
    - `otherProviderCannotReadLayout`: `404`.
    - `templatesAreListed`: 3 mẫu, đúng `seatCount` 9/28/36.
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test '-Dtest=SeatLayoutTemplateTest,SeatClassAndVehicleTypeTest,SeatLayoutTest'` → FAIL.
- [ ] **Step 3: Implement.** Tạo sơ đồ trong một transaction: chèn `vehicle_layout` rồi chèn toàn bộ `seat` bằng `JdbcTemplate.batchUpdate`. Bắt vi phạm unique index tên → mã `…_NAME_TAKEN`.
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/transport-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** `feat(transport): let providers manage seat classes, vehicle types and seat layouts`

### Task 4: Xe (task 17, phần 2)

**Files:**
- Create: `T/fleet/domain/{Vehicle.java, VehicleStatus.java, VehicleService.java, PlateNumbers.java}`, `T/fleet/infra/VehicleRepository.java`, `T/fleet/api/{VehicleController.java, VehicleRequest.java, VehicleStatusRequest.java, VehicleResponse.java}`; Modify: `T/fleet/FleetErrorCodes.java`
- Test: `TT/fleet/PlateNumbersTest.java`, `TT/fleet/VehicleManagementTest.java`

**Interfaces:**
- Consumes: Task 3 (`VehicleType`, sơ đồ ghế, `SeatLayoutSummary`); Task 2 `OpenTripQueries.vehicleHasOpenTrips`.
- Produces:
  - `PlateNumbers.normalize(String raw): String`, theo C11; không hợp lệ → `IllegalArgumentException`. Sao chép từ ride-service.
  - `VehicleRequest(@NotBlank @Size(max=20) String plate, @NotNull UUID vehicleTypeId, @NotNull UUID layoutId)`. Biển số sai dạng → `422`, `field` = `plate`. Loại xe hoặc sơ đồ không thuộc nhà xe → `422 VEHICLE_TYPE_NOT_FOUND` / `SEAT_LAYOUT_NOT_FOUND`, `field` tương ứng.
  - `VehicleResponse(UUID vehicleId, String plate, VehicleStatus status, boolean inUse, VehicleTypeResponse vehicleType, SeatLayoutSummary layout)`.
  - Endpoint:
    - `GET /api/vehicles?status=` → danh sách sắp theo biển số.
    - `POST /api/vehicles` → `201`.
    - `GET /api/vehicles/{id}`.
    - `PUT /api/vehicles/{id}`: đổi `layoutId` khi `vehicleHasOpenTrips` → `409 VEHICLE_IN_USE`; đổi biển số hoặc loại xe thì luôn được.
    - `PUT /api/vehicles/{id}/status`.
  - Mã lỗi: `VEHICLE_NOT_FOUND` (404), `PLATE_ALREADY_REGISTERED` (409), `VEHICLE_IN_USE` (409).

- [ ] **Step 1: Viết test thất bại**
  - `PlateNumbersTest`: `"29b-123.45"` → `29B12345`; `" 51F 678.90 "` → `51F67890`; `"ABC"`, `""` → lỗi.
  - `VehicleManagementTest`:
    - `providerRegistersVehicle`: `201`; phản hồi có loại xe (kèm `category`) và sơ đồ (kèm `seatCount`); `plate` giữ nguyên cách viết của người nhập.
    - `samePlateWrittenDifferentlyIsRejected`: nhà xe A đăng ký `"29b-123.45"`, nhà xe B đăng ký `"29B 12345"` → `409 PLATE_ALREADY_REGISTERED`; A cập nhật xe của chính mình với `"29B12345"` → `200`.
    - `concurrentRegistrationOfSamePlate`: hai luồng cùng `POST` một biển số → một `201`, một `409`.
    - `foreignVehicleTypeOrLayoutIsRejected`: `422`, `field` = `vehicleTypeId` hoặc `layoutId`.
    - `vehicleWithTripOnSaleKeepsItsLayout`: đổi `layoutId` → `409 VEHICLE_IN_USE`; đổi loại xe → `200`; `INACTIVE` → `200`.
    - `otherProviderCannotSeeVehicle`: `GET`, `PUT` → `404`; danh sách của B rỗng.
    - `invalidPlateReturns422`.
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test '-Dtest=PlateNumbersTest,VehicleManagementTest'` → FAIL.
- [ ] **Step 3: Implement.** Bắt vi phạm unique `plate_normalized` → `PLATE_ALREADY_REGISTERED`.
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/transport-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** `feat(transport): let providers register coaches and limousines`

---

## Phần B – Frontend

Đường dẫn viết tắt: `P` = `base-frontend/src/areas/provider`.

### Task 5: Trang tuyến đường

**Files:**
- Create: `P/catalog/{api.ts, types.ts, catalogErrors.ts, testData.ts}`, `P/pages/{RouteListPage.tsx, RouteEditPage.tsx}` cùng file `.test.tsx` tương ứng, `P/catalog/StopPicker.tsx`
- Modify: `P/routes.tsx` (`routes`, `routes/new`, `routes/:routeId`), `P/ProviderLayout.tsx` (mục "Tuyến đường", icon `IconRoute`)

**Interfaces:**
- Consumes: Task 1–2 (`/stops/suggestions`, `POST /stops`, `/routes`, mã lỗi).
- Produces:
  - `useRoutes(status?)`, `useRoute(id)`, `saveRoute(id | null, input)`, `setRouteStatus(id, status)`, `createStop(input)`; các type `Route`, `RouteSummary`, `RouteStopInput`.
  - `catalogErrorMessage(error)` với các thông báo:
    - `ROUTE_IN_USE`: "Tuyến đang có chuyến mở bán, không đổi được điểm dừng."
    - `STOP_ALREADY_EXISTS`: "Điểm dừng này đã có, hãy chọn trong danh sách."
    - `PROVIDER_ACCESS_DENIED`: "Tài khoản chưa thuộc nhà xe đã được duyệt."
  - Task 6 dùng chung hàm này, bổ sung các mã của đội xe.

Nội dung các trang:
- `RouteListPage`: bảng gồm tên, "Điểm đầu → Điểm cuối", số điểm dừng, trạng thái; nút "Thêm tuyến"; nút "Ngừng dùng"/"Dùng lại" trên mỗi dòng.
- `RouteEditPage`:
  - ô tên tuyến;
  - danh sách điểm dừng có thứ tự, mỗi dòng gồm: tên điểm, ô "Phút từ điểm đầu", checkbox "Đón", checkbox "Trả", nút ↑/↓/xoá;
  - `StopPicker` để thêm điểm (gợi ý theo `query`, kèm lựa chọn "Tạo điểm dừng mới" mở form tên và tỉnh);
  - nút "Lưu tuyến".
- Kiểm tra trên client theo C4, cùng thông báo lỗi với server, trước khi gửi. Khi `inUse`, hiện cảnh báo và khoá danh sách điểm dừng, chỉ cho đổi tên.

- [ ] **Step 1: Viết test thất bại**
  - `RouteListPage.test.tsx`: `hiện danh sách tuyến của nhà xe`; `ngừng dùng gọi PUT status INACTIVE`.
  - `RouteEditPage.test.tsx`:
    - `tạo tuyến 3 điểm gửi đúng body theo thứ tự`;
    - `nút ↑ đổi thứ tự điểm dừng trước khi gửi`;
    - `offset không tăng dần thì báo lỗi, không gọi API`;
    - `tuyến đang có chuyến mở bán khoá danh sách điểm dừng`;
    - `ROUTE_IN_USE từ server hiện thông báo tiếng Việt`.
- [ ] **Step 2: Chạy** `npx vitest run src/areas/provider` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy** `npm run verify` → pass.
- [ ] **Step 5: Commit** `feat(frontend): let providers manage routes and stop order`

### Task 6: Trang đội xe: hạng ghế, loại xe, sơ đồ ghế, xe

**Files:**
- Create: `P/fleet/{api.ts, types.ts, testData.ts}`, `P/fleet/SeatMap.tsx`, `P/pages/{FleetSettingsPage.tsx, SeatLayoutListPage.tsx, SeatLayoutDetailPage.tsx, VehicleListPage.tsx}` cùng file `.test.tsx` tương ứng
- Modify: `P/catalog/catalogErrors.ts` (thêm các mã của Task 3–4), `P/routes.tsx` (`fleet`, `seat-layouts`, `seat-layouts/:layoutId`, `vehicles`), `P/ProviderLayout.tsx` (mục "Xe", "Sơ đồ ghế", "Hạng ghế & loại xe")

**Interfaces:**
- Consumes: Task 3–4.
- Produces: `SeatMap({ seats, selected, onSelect })`: lưới theo `deck` → `rowNo` × `colNo`, mỗi ô hiện mã ghế và màu theo hạng ghế, kèm chú thích màu. Sprint 2 dùng lại component này cho sơ đồ ghế của khách.

Nội dung các trang:
- `FleetSettingsPage`: hai thẻ.
  - "Hạng ghế": danh sách; form tên và tiện ích, tiện ích nhập dạng tag (`TagsInput` của Mantine).
  - "Loại xe": danh sách; form tên và loại ("Xe khách" / "Limousine").
- `SeatLayoutListPage`: danh sách sơ đồ; form "Tạo từ mẫu" gồm: chọn mẫu (kèm số ghế), tên, hạng ghế mặc định, và với mẫu 2 tầng thì thêm hạng ghế cho tầng 2.
- `SeatLayoutDetailPage`: `SeatMap`. Bấm chọn nhiều ghế, chọn hạng, rồi "Áp dụng" để gửi `PUT seat-classes`. Khi `inUse`, khoá chỉnh sửa và hiện cảnh báo.
- `VehicleListPage`: bảng gồm biển số, loại xe (kèm nhãn Xe khách/Limousine), sơ đồ (kèm số ghế), trạng thái. Form thêm/sửa gồm biển số, loại xe, sơ đồ; kiểm tra biển số trên client giống C11. Có nút "Ngừng dùng"/"Dùng lại".

- [ ] **Step 1: Viết test thất bại**
  - `FleetSettingsPage.test.tsx`: `tạo hạng ghế gửi tiện ích dạng mảng`; `trùng tên hạng ghế hiện lỗi dưới ô tên`; `tạo loại xe limousine`.
  - `SeatLayoutListPage.test.tsx`: `tạo sơ đồ giường nằm 2 tầng gửi deckSeatClassIds cho tầng 2`.
  - `SeatLayoutDetailPage.test.tsx`: `hiện 2 tầng và mã ghế`; `chọn 2 ghế đổi hạng gửi đúng assignments`; `sơ đồ đang dùng thì khoá chỉnh sửa`.
  - `VehicleListPage.test.tsx`: `thêm xe gửi đúng body`; `biển số sai dạng không gọi API`; `PLATE_ALREADY_REGISTERED hiện dưới ô biển số`; `VEHICLE_IN_USE khi đổi sơ đồ hiện thông báo`.
- [ ] **Step 2: Chạy** `npx vitest run src/areas/provider` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy** `npm run verify` → pass.
- [ ] **Step 5: Commit** `feat(frontend): let providers manage seat classes, seat layouts and vehicles`

---

## Phần C – Hoàn tất

### Task 7: Tài liệu và kiểm tra end-to-end

**Files:** Modify: `README.md` (bảng tính năng: task 16–17 "Đã có"), `docs/coach-booking-design-plan/coach-booking-design.md` (§14: ghi rằng task 16–17 làm theo plan này).

- [ ] **Step 1:** Chạy `.\mvnw.cmd verify` trong `base-backend` → `BUILD SUCCESS`. Chạy `npm run verify` trong `base-frontend` → pass.
- [ ] **Step 2: Kiểm tra end-to-end** trên stack local, đăng nhập bằng một nhà xe đã duyệt (có thể là nhà xe tạo theo luồng task 15):
  1. Tạo hạng ghế "VIP" (Wifi, Nước uống) và "Thường"; tạo loại xe "Limousine 9 chỗ" (`LIMOUSINE`).
  2. Tạo sơ đồ từ mẫu `LIMOUSINE_9`, đổi hàng 1 sang VIP.
  3. Thêm xe `29F-123.45`.
  4. Tạo một điểm dừng mới; tạo tuyến 3 điểm rồi đổi thứ tự.
  5. Đăng nhập `provider@demo.local` (nhà xe khác): không thấy tài nguyên nào ở trên; gọi thẳng id của chúng thì nhận 404.
  6. Ẩn danh vẫn tìm chuyến demo như trước.
- [ ] **Step 3: Commit** `docs: document provider catalog management`

---

## Đối chiếu với tài liệu thiết kế

| Yêu cầu | Task |
|---|---|
| Thêm, sửa, ngừng sử dụng tuyến (xlsx 16) | 2, 5 |
| Sắp xếp thứ tự điểm dừng; điểm đón/trả qua `RouteStop` (xlsx 16, §5.1) | 2, 5 |
| Nhà xe không xem/sửa dữ liệu nhà xe khác (xlsx 16, §12.2) | 1–4 (C1, C2), Review Focus 1 |
| Khai báo xe khách và limousine (xlsx 17) | 3 (loại xe, C8), 4, 6 |
| Hạng ghế, tiện ích (xlsx 17, §5.1 `SeatClass`) | 3, 6 |
| Tạo sơ đồ ghế từ mẫu có sẵn (xlsx 17) | 3 (C10), 6 |
| Không đổi xe, sơ đồ ghế, điểm đón/trả của chuyến đã mở bán (§7.1, ADR-002 §4.3, §12) | 2–4 (C5) |
| Chuẩn bị cho task 18–19: tài nguyên `INACTIVE` không dùng cho chuyến mới; `category` cho bộ lọc loại xe | C6, C8 |

## Ghi chú cho task 18 (mở bán chuyến)

> **Đã xử lý** trong `trip-management-implementation-plan.md` (quyết định T8): cấu hình bị đóng băng trước khi gọi booking-service, thay cho bước 2 bên dưới.

Review cuối của plan này tìm ra một race. Plan này **chưa** xử lý, task 18 phải xử lý:

- Khoá C5 dựa vào trạng thái chuyến **đã commit**.
- `TripOpeningService.open` lại đọc sơ đồ ghế và `route_stop` bên ngoài transaction, gọi booking-service, rồi mới chuyển `DRAFT → ON_SALE`.
- Nếu một lần sửa điểm dừng, đổi sơ đồ xe hoặc đổi hạng ghế commit đúng vào khoảng giữa hai bước đó, booking-service sẽ giữ bản chụp cũ, trong khi tìm chuyến hiển thị dữ liệu mới. Đây đúng là điều §7.1 và ADR-002 §4.3/§12 cấm.
- Hiện tại chỉ `DemoTripGenerator` (profile local) tạo ra được tình huống này.

Task 18 phải:
1. Khoá dòng `route`, `vehicle`, `vehicle_layout` (`FOR UPDATE`) trong mọi lần sửa danh mục. `SeatLayoutService.assign` hiện chưa khoá.
2. Khi chuyển `DRAFT → ON_SALE`, chạy trong một transaction có `FOR SHARE` trên tuyến, xe và sơ đồ của chuyến; kiểm tra bản chụp vẫn còn đúng (so `updated_at` hoặc phiên bản lấy lúc chụp). Nếu đã cũ thì báo lỗi mở bán hoặc khởi tạo lại kho ghế.
