# UI Phase 1 – Backend Implementation Plan (1/2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nhà xe nhập được Phường/Xã cho điểm dừng, tự tạo sơ đồ ghế, đổi tên ghế, được báo rõ khi ngày bắt đầu sau ngày kết thúc, và có số liệu cho trang Tổng quan.

**Architecture:** Mọi thay đổi backend nằm trong `transport-service`, theo mẫu sẵn có: controller → service → `*Queries` (JDBC), lỗi Problem Details có `code`. Hai ô nhập nhỏ gắn liền với hợp đồng API mới (Phường/Xã, thông báo ngày) được sửa ngay trên màn hình hiện tại, để sau plan này ứng dụng vẫn chạy trọn vẹn. Giao diện mới nằm ở plan 2/2.

**Tech Stack:** Java 21, Spring Boot 4.2, `NamedParameterJdbcTemplate`, Flyway, PostgreSQL 19, Testcontainers 2 · React 19, TypeScript, Mantine 9, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-23-ui-phase-1-design.md` (mục Backend và Tổng quan nhà xe). Plan tiếp theo: `docs/superpowers/plans/2026-12-23-ui-phase-1-frontend.md`.

## Quyết định bổ sung (designer call)

| # | Quyết định |
|---|---|
| B1 | **Phường/Xã bắt buộc với điểm dừng tạo mới** (`ward`, tối đa 100 ký tự). Cột trong DB cho phép `null` vì các điểm dừng cũ chưa có. Điểm dừng mẫu được bổ sung phường; điểm dừng cũ do người dùng tự tạo chỉ hiện tỉnh/thành (hệ thống chưa có chức năng sửa điểm dừng) |
| B2 | **Trùng điểm dừng** = cùng tên, tỉnh/thành và phường/xã. Tỉnh sau sáp nhập rất rộng nên hai phường có thể có điểm cùng tên. So sánh bỏ dấu, bỏ hoa thường và bỏ tiền tố: "P. Hoàng Mai", "Phường Hoàng Mai", "hoang mai" là một. Điểm cũ chưa có phường mà cùng tên, cùng tỉnh vẫn bị coi là trùng |
| B3 | **Danh sách tuyến** trả thêm `firstStopAddress`, `lastStopAddress`: `address, ward, province` nối bằng dấu phẩy, bỏ phần trống. Các trường cũ giữ nguyên |
| B4 | **Sơ đồ tự tạo có một tầng**, tối đa **16 hàng × 6 cột = 96 ghế**. booking-service chỉ nhận tối đa 100 ghế mỗi chuyến; vượt mức này thì sơ đồ tạo được nhưng chuyến không mở bán được. Xe hai tầng vẫn tạo từ mẫu |
| B5 | Client gửi `seatCount` và danh sách ghế kèm vị trí, được để ô trống. Server kiểm tra `seatCount ≤ rows × cols` và `seatCount` bằng số ghế trong danh sách |
| B6 | **Tên ghế** 1–10 ký tự: chữ, số, dấu cách, `.`, `-`; bắt đầu và kết thúc bằng chữ hoặc số. Khoảng trắng thừa được bỏ. Trong một sơ đồ không trùng nhau, không phân biệt hoa thường. Giới hạn 10 là của cột `seat_code` ở cả hai service |
| B7 | **Đổi tên từng ghế một.** Bị khoá khi sơ đồ có chuyến đang bán, giống đổi hạng ghế: mã ghế đã được chép sang booking-service lúc mở bán |
| B8 | **Kích thước sơ đồ** (`decks`, `rows`, `cols`) lấy từ vị trí ghế lớn nhất, không thêm cột. Hàng hoặc cột cuối không có ghế nào thì không được tính |
| B9 | **Tổng quan nhà xe**: một endpoint. Chỉ đếm chuyến **chưa khởi hành**, vì chưa có tác vụ nào chuyển chuyến đã chạy sang `DEPARTED`; đếm cả chuyến cũ thì "đang bán" sẽ tăng mãi |
| B10 | **Người đại diện** = họ tên tài khoản đang đăng nhập, lấy ở frontend. Mỗi nhà xe hiện chỉ có đúng một tài khoản là người nộp hồ sơ, nên không thêm trường mới |
| B11 | **Tổng quan admin** không cần endpoint mới: ba API danh sách đã trả `totalElements` theo trạng thái |

## Global Constraints

- Lệnh chạy trong `base-backend/` bằng `.\mvnw.cmd`, cần Docker đang chạy. Frontend trong `base-frontend/`, cổng chất lượng `npm run verify`. **Không thêm dependency.**
- Không sửa migration đã có; migration mới là `V7__stop_ward.sql`.
- `detail` của lỗi viết tiếng Anh; giao diện hiện tiếng Việt theo `code`. Lỗi dữ liệu nhập là 422, trạng thái xung đột là 409, id trên đường dẫn không thuộc nhà xe là 404.
- Mọi truy vấn quản lý lọc theo `ProviderAccess.require(jwt).providerId()`. Endpoint mới phải khai báo trong `EndpointAccessTest.ENDPOINTS`.
- Làm trên nhánh `base`. Commit với đường dẫn cụ thể (`git commit -m "…" -- <paths>`), không đụng tới `docs/product/`, `docs/assets/`, `.idea/`, `docs/private/`. Không push. Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Viết tắt: `T` = `base-backend/services/transport-service/src/main/java/com/transportation/transport`, `TT` = thư mục test tương ứng, `F` = `base-frontend/src`.

## Review Focus

1. Điểm dừng cũ chưa có phường: tạo lại đúng tên và tỉnh đó kèm phường → báo đã tồn tại, không sinh bản trùng (Task 1).
2. Hai điểm cùng tên khác phường: khách phải phân biệt được trong ô gợi ý (Task 1).
3. Tên ghế gõ khác hoa thường hoặc thừa dấu cách (`vip 1`, `VIP  1`) → coi là trùng (Task 3, 4).
4. Đổi tên ghế khi sơ đồ có chuyến đang bán → từ chối, tên giữ nguyên (Task 4).
5. Nhà xe mới, chưa có tuyến, xe hay chuyến nào → Tổng quan trả toàn số 0, không lỗi (Task 6).

---

### Task 1: Phường/Xã cho điểm dừng

**Files:**
- Create: `base-backend/services/transport-service/src/main/resources/db/migration/V7__stop_ward.sql`, `T/catalog/domain/WardNames.java`, `TT/catalog/WardNamesTest.java`, `F/shared/lib/address.ts`, `F/shared/lib/address.test.ts`
- Modify: `T/catalog/api/{CreateStopRequest,StopSuggestion}.java`, `T/catalog/domain/StopService.java`, `T/catalog/infra/StopQueries.java`, `…/db/seed/R__local_demo_catalog.sql`
- Modify: `F/areas/provider/catalog/{StopPicker.tsx,types.ts,testData.ts}`, `F/areas/customer/trips/{StopAutocomplete.tsx,types.ts}` và nơi TypeScript báo thiếu `ward`
- Test: `TT/catalog/StopCreationTest.java`, `TT/common/web/EndpointAccessTest.java`, `F/areas/provider/pages/RouteEditPage.test.tsx`, `F/areas/customer/trips/SearchForm.test.tsx`

**Interfaces:**
- Produces: `CreateStopRequest(String name, String ward, String province, String address)`; `StopSuggestion(UUID stopId, String name, String ward, String province)`; `WardNames.key(String ward): String`; TS `Stop = { stopId: string; name: string; ward: string | null; province: string | null }`, `placeOf(place: { ward: string | null; province: string | null }): string`.

- [ ] **Step 1: Viết test backend**

```java
// WardNamesTest
@ParameterizedTest
@ValueSource(strings = {"P. Hoàng Mai", "p.hoàng mai", "Phường Hoàng Mai", "P Hoàng Mai", " hoang  mai "})
void sameWard(String text) { assertThat(WardNames.key(text)).isEqualTo("hoang mai"); }

@Test void nameStartingWithPIsKept() { assertThat(WardNames.key("Phú Lương")).isEqualTo("phu luong"); }
@Test void communeAndTown() {
    assertThat(WardNames.key("Xã Ba Vì")).isEqualTo("ba vi");
    assertThat(WardNames.key("Thị trấn Sa Pa")).isEqualTo("sa pa");
}
```

`StopCreationTest`: helper thành `create(bearer, name, ward, province)`; các test cũ truyền `"P. Đồng Văn"`. Thêm:

```java
@Test void wardIsStoredAndReturned()                 // 201, $.ward = "P. Đồng Văn"; suggestions trả đúng ward
@Test void sameNameInAnotherWardIsAllowed()          // cùng tên, cùng "Hà Nam", "P. Phủ Lý" rồi "P. Đồng Văn" → 201, 201
@Test void sameWardWrittenDifferentlyIsRejected()    // "P. Phủ Lý" rồi "Phường phủ lý" → 409 STOP_ALREADY_EXISTS kèm stopId cũ
@Test void oldStopWithoutWardStillBlocksItsName()    // insert bằng jdbc với ward null, tạo lại kèm ward → 409, stopId là điểm cũ
@Test void wardIsRequired()                          // ward "" → 422, errors[*].field có "ward"
```

`EndpointAccessTest`: body của `POST /api/stops` thêm `"ward":"P. Từ Liêm"`.

- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test "-Dtest=WardNamesTest,StopCreationTest"` → FAIL (chưa biên dịch được).
- [ ] **Step 3: Viết migration**

```sql
-- Ward/commune of a stop. Null for stops created before this column.
ALTER TABLE stop ADD COLUMN ward varchar(100);
DROP INDEX stop_name_province_key;
CREATE UNIQUE INDEX stop_place_key ON stop (name_normalized, coalesce(province, ''), coalesce(ward, ''));
```

- [ ] **Step 4: Viết mã backend**
  - `WardNames.key`: `TextNormalizer.normalize` rồi bỏ một tiền tố khớp `^(?:(?:phuong|xa|thi tran|dac khu)\s+|(?:p|x|tt)(?:\.\s*|\s+))`.
  - `StopQueries.insert(id, name, normalizedName, ward, province, address, now)`; `findSame(normalizedName, ward, province)`: cùng tỉnh, và phường của điểm cũ trống hoặc cùng `WardNames.key`; `idByNormalizedNameAndProvince` đổi thành `idByPlace(normalizedName, ward, province)`. Mọi `select` trả `StopSuggestion` lấy thêm `ward`.
  - `CreateStopRequest.ward`: `@NotBlank @Size(max = 100)`.
- [ ] **Step 5: Bổ sung phường cho điểm dừng mẫu.** Trong seed, ngay sau `INSERT INTO stop`:

```sql
UPDATE stop s SET ward = w.ward FROM (VALUES
    ('00000000-0000-0000-0000-00000000b001'::uuid, 'P. Từ Liêm'),
    ('00000000-0000-0000-0000-00000000b002'::uuid, 'P. Hoàng Mai'),
    ('00000000-0000-0000-0000-00000000b003'::uuid, 'P. Hoàng Liệt'),
    ('00000000-0000-0000-0000-00000000b004'::uuid, 'P. Lê Chân'),
    ('00000000-0000-0000-0000-00000000b005'::uuid, 'P. Gia Viên'),
    ('00000000-0000-0000-0000-00000000b006'::uuid, 'P. Hoa Lư'),
    ('00000000-0000-0000-0000-00000000b007'::uuid, 'P. Hàm Rồng'),
    ('00000000-0000-0000-0000-00000000b008'::uuid, 'P. Phủ Lý')) AS w(id, ward)
WHERE s.id = w.id AND s.ward IS NULL;
```

- [ ] **Step 6: Chạy** `.\mvnw.cmd -pl services/transport-service test "-Dtest=WardNamesTest,StopCreationTest,StopSuggestionTest,DemoTripGeneratorTest,EndpointAccessTest"` → `BUILD SUCCESS`.
- [ ] **Step 7: Viết test frontend**

```ts
// address.test.ts
expect(placeOf({ ward: 'P. Hoàng Mai', province: 'Hà Nội' })).toBe('P. Hoàng Mai, Hà Nội')
expect(placeOf({ ward: null, province: 'Hà Nội' })).toBe('Hà Nội')
expect(placeOf({ ward: null, province: null })).toBe('')
```

`RouteEditPage.test.tsx`:
  - `it('tạo điểm dừng mới gửi cả phường/xã')`: điền "Tên điểm dừng mới", "Phường/Xã", "Tỉnh/thành", bấm "Tạo và thêm" → body POST `/stops` là `{ name: 'Bến xe Cầu Rào', ward: 'P. Gia Viên', province: 'Hải Phòng' }`.
  - `it('thiếu phường/xã thì báo lỗi, không gọi API')` → hiện "Nhập tên, phường/xã và tỉnh/thành của điểm dừng."; không có POST `/stops`.

`SearchForm.test.tsx`: `it('hai điểm cùng tên phân biệt bằng phường/xã')`: gợi ý trả hai điểm "Bến xe Trung tâm" ở "P. Phủ Lý, Hà Nam" và "P. Đồng Văn, Hà Nam" → danh sách hiện cả hai dòng địa chỉ.

- [ ] **Step 8: Chạy** `npx vitest run src/shared/lib/address.test.ts src/areas/provider/pages/RouteEditPage.test.tsx src/areas/customer/trips/SearchForm.test.tsx` → các test mới FAIL.
- [ ] **Step 9: Viết mã frontend.** `StopPicker` thêm ô "Phường/Xã" giữa tên và tỉnh; kết quả tìm hiện `tên · placeOf(stop)`. `StopAutocomplete` dùng `renderOption` của `Select`: dòng một là tên, dòng hai là `placeOf` cỡ `xs` màu mờ; nhãn của lựa chọn vẫn là tên để ô nhập và URL không đổi. Điểm khôi phục từ URL có `ward: null`.
- [ ] **Step 10: Chạy** `npm run verify` → mọi bước xanh.
- [ ] **Step 11: Commit** `feat(transport): record the ward of a stop`.

### Task 2: Địa chỉ đầy đủ trong danh sách tuyến

**Files:**
- Modify: `T/route/api/{RouteSummary,RouteResponse}.java`, `T/route/infra/RouteStopQueries.java`, `F/areas/provider/catalog/{types.ts,testData.ts}`
- Test: `TT/route/RouteManagementTest.java`

**Interfaces:**
- Produces: `RouteSummary(…, String firstStopName, String lastStopName, String firstStopAddress, String lastStopAddress)`; `RouteResponse.Stop` có thêm `String ward` sau `name`. TS tương ứng: `RouteSummary.firstStopAddress/lastStopAddress: string | null`, `RouteStop.ward: string | null`.

- [ ] **Step 1: Viết test** `routeListShowsFullAddresses`: điểm đầu có `address='Số 20 Phạm Hùng'`, `ward='P. Từ Liêm'`, tỉnh "Hà Nội"; điểm cuối chỉ có tỉnh "Hà Nam" → `$[0].firstStopAddress = "Số 20 Phạm Hùng, P. Từ Liêm, Hà Nội"`, `$[0].lastStopAddress = "Hà Nam"`; `GET /api/routes/{id}` trả `$.stops[0].ward = "P. Từ Liêm"`.
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test "-Dtest=RouteManagementTest"` → test mới FAIL.
- [ ] **Step 3: Sửa truy vấn** bằng `nullif(concat_ws(', ', s.address, s.ward, s.province), '')` trong hai truy vấn con như `first_stop`/`last_stop`.
- [ ] **Step 4: Chạy lại lệnh ở Step 2** → PASS. Cập nhật kiểu và dữ liệu test frontend, `npm run typecheck` xanh.
- [ ] **Step 5: Commit** `feat(transport): show full stop addresses in the route list`.

### Task 3: Sơ đồ ghế tự tạo

**Files:**
- Create: `T/fleet/domain/SeatCodes.java`, `T/fleet/api/CreateCustomSeatLayoutRequest.java`, `TT/fleet/SeatCodesTest.java`, `TT/fleet/CustomSeatLayoutTest.java`
- Modify: `T/fleet/FleetErrorCodes.java`, `T/fleet/api/{SeatLayoutController,SeatLayoutSummary}.java`, `T/fleet/domain/SeatLayoutService.java`, `T/fleet/infra/SeatLayoutQueries.java`, `TT/common/web/EndpointAccessTest.java`

**Interfaces:**
- Produces:
  - `POST /api/providers/me/seat-layouts/custom` → 201 `SeatLayoutResponse`.
  - `CreateCustomSeatLayoutRequest(@NotBlank @Size(max=100) String name, @Min(1) @Max(16) int rows, @Min(1) @Max(6) int cols, @Min(1) int seatCount, @NotNull UUID defaultSeatClassId, @NotEmpty List<@NotNull @Valid SeatPosition> seats)`; `SeatPosition(@NotNull @Pattern(regexp = SeatCodes.PATTERN) String seatCode, int row, int col)`.
  - `SeatCodes.PATTERN`, `SeatCodes.clean(String): String` (null → null), `SeatCodes.key(String): String`.
  - `SeatLayoutService.createCustom(UUID providerId, CreateCustomSeatLayoutRequest request): SeatLayoutResponse`.
  - `SeatLayoutSummary(UUID layoutId, String name, int seatCount, int decks, int rows, int cols, List<String> seatClassNames)`.
  - Mã lỗi `SEAT_COUNT_EXCEEDS_GRID`, `SEAT_CODE_TAKEN`.

- [ ] **Step 1: Viết test**

```java
// SeatCodesTest: clean + PATTERN
"  VIP   06 " → "VIP 06" hợp lệ;  "A01", "Ghế 1", "B.2-3" hợp lệ
"" , "VIP 0000001" (11 ký tự), "-A1", "A,1", "A1." không hợp lệ
key("VIP 1") equals key("vip 1")
"Ghế 1" viết dạng NFD (dấu tách rời) → clean ra dạng NFC, hợp lệ
```

`CustomSeatLayoutTest` (cùng annotation và `setUp` như `SeatLayoutTest`; helper `body(rows, cols, seatCount, seatsJson)`):

```java
@Test void createsSeatsWithGapsAndCustomNames()
// 2×3, seatCount 4: A01(1,1) A02(1,3) "VIP 03"(2,1) A04(2,2) → 201, seatCount 4,
// seats theo thứ tự (1,1)(1,3)(2,1)(2,2), deck đều là 1; seats[2].seatCode = "VIP 03"
// GET /seat-layouts → decks 1, rows 2, cols 3
@Test void seatCountAboveGridIsRejected()
// 8×4, seatCount 35, 32 ghế → 422 SEAT_COUNT_EXCEEDS_GRID, errors[0].field "seatCount", $.maxSeats = 32
@Test void seatCountMustMatchTheSeats()        // seatCount 3, gửi 2 ghế → 422 VALIDATION_ERROR, field "seats"
@Test void seatOutsideTheGridIsRejected()      // 2×2, ghế (3,1) → 422 VALIDATION_ERROR, field "seats[0].row"; (1,3) → "seats[0].col"
@Test void twoSeatsInOneCellAreRejected()      // → 422 VALIDATION_ERROR, field "seats[1]"
@Test void sameNameIgnoringCaseIsRejected()    // "vip 1", "VIP  1" → 422 SEAT_CODE_TAKEN, field "seats[1].seatCode"
@Test void gridLimits()                        // rows 17 → field "rows"; cols 7 → "cols"; 16×6 đủ 96 ghế → 201
@Test void seatClassOfAnotherProviderIsRejected() // → 422 SEAT_CLASS_NOT_FOUND, field "defaultSeatClassId"
@Test void failedCreationLeavesNoLayout()      // sau một lần 422, GET /seat-layouts trả []
```

`SeatLayoutTest.createFromSleeperTemplateWithDeckClasses` thêm `$[0].decks=2, $[0].rows=6, $[0].cols=3`. `EndpointAccessTest` thêm endpoint `PROVIDER POST …/seat-layouts/custom` với body 1×1, một ghế.

- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test "-Dtest=SeatCodesTest,CustomSeatLayoutTest"` → FAIL.
- [ ] **Step 3: Viết mã**
  - `PATTERN = "^[\\p{L}\\p{N}](?:[\\p{L}\\p{N} .-]{0,8}[\\p{L}\\p{N}])?$"`; `clean` = NFC, `strip()`, gộp khoảng trắng; `key` = chữ thường theo `Locale.ROOT`. Constructor gọn của `SeatPosition` gán `seatCode = SeatCodes.clean(seatCode)` để `@Pattern` kiểm tra giá trị đã làm sạch.
  - Thứ tự kiểm tra trong `createCustom`: `seatCount > rows × cols` → số ghế khớp danh sách → từng ghế (vị trí, ô trùng, tên trùng) → hạng ghế. `SEAT_COUNT_EXCEEDS_GRID` kèm `.withProperty("maxSeats", rows * cols)`.
  - `SeatLayoutQueries.list`: thêm `coalesce(max(s.deck), 0)`, `max(s.row_no)`, `max(s.col_no)`.
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/transport-service test "-Dtest=SeatCodesTest,CustomSeatLayoutTest,SeatLayoutTest,VehicleManagementTest,EndpointAccessTest"` → `BUILD SUCCESS`.
- [ ] **Step 5: Cập nhật** `SeatLayoutSummary` trong `F/areas/provider/fleet/{types.ts,testData.ts}` (`decks`, `rows`, `cols`: number); `npm run typecheck` xanh.
- [ ] **Step 6: Commit** `feat(transport): let providers draw their own seat layout`.

### Task 4: Đổi tên ghế

**Files:**
- Create: `T/fleet/api/SeatRenameRequest.java`
- Modify: `T/fleet/api/SeatLayoutController.java`, `T/fleet/domain/SeatLayoutService.java`, `T/fleet/infra/SeatLayoutQueries.java`, `TT/common/web/EndpointAccessTest.java`
- Test: `TT/fleet/SeatRenameTest.java`

**Interfaces:**
- Consumes: `SeatCodes`, `FleetErrorCodes.SEAT_CODE_TAKEN` (Task 3).
- Produces: `PUT /api/providers/me/seat-layouts/{layoutId}/seat-name`, body `SeatRenameRequest(@NotBlank String seatCode, @NotNull @Pattern(regexp = SeatCodes.PATTERN) String newSeatCode)` → 200 `SeatLayoutResponse`; `SeatLayoutService.rename(UUID providerId, UUID layoutId, SeatRenameRequest request)`.

- [ ] **Step 1: Viết test** `SeatRenameTest` (sơ đồ `LIMOUSINE_9`):

```java
@Test void renamesOneSeat()                  // L05 → " VIP  05 " → 200, seats[4].seatCode "VIP 05"; ghế khác giữ nguyên; seat.id trong DB không đổi
@Test void nameUsedByAnotherSeatIsRejected() // L05 → "l06" → 422 SEAT_CODE_TAKEN, field "newSeatCode"; DB vẫn là L05
@Test void changingOnlyTheCaseIsAllowed()    // L05 → "l05" → 200
@Test void unknownSeat()                     // "Z99" → 422 SEAT_NOT_FOUND, field "seatCode"
@Test void invalidName()                     // "A,1" → 422, field "newSeatCode"
@Test void layoutOnSaleIsLocked()            // có chuyến ON_SALE → 409 SEAT_LAYOUT_IN_USE, tên giữ nguyên
@Test void layoutOfAnotherProvider()         // → 404 SEAT_LAYOUT_NOT_FOUND
```

- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test "-Dtest=SeatRenameTest"` → FAIL.
- [ ] **Step 3: Viết `rename`** theo đúng trình tự của `assign`: `layouts.lock` → kiểm tra chuyến đang bán → kiểm tra ghế và tên → `update` → `touch`. `newSeatCode` được `clean` trong constructor gọn.
- [ ] **Step 4: Khai báo endpoint** trong `EndpointAccessTest`, chạy `"-Dtest=SeatRenameTest,SeatLayoutTest,EndpointAccessTest"` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** `feat(transport): rename a seat of a layout`.

### Task 5: Ngày bắt đầu không được sau ngày kết thúc

**Files:**
- Modify: `T/trip/management/TripManagementErrorCodes.java`, `T/trip/management/domain/TripScheduleService.java`, `F/areas/provider/trips/{tripErrors.ts,tripRules.ts}`, `F/areas/provider/pages/TripFormPage.tsx`
- Test: `TT/trip/management/TripScheduleTest.java`, `F/areas/provider/pages/TripFormPage.test.tsx`

**Interfaces:**
- Produces: mã lỗi `START_DATE_AFTER_END_DATE` (422, field `startDate`); TS `START_AFTER_END = 'Ngày bắt đầu không được sau ngày kết thúc.'` và `startsAfterEnd(start: string, end: string): boolean` trong `tripRules.ts`.

- [ ] **Step 1: Sửa và thêm test backend**

```java
@Test void startAfterEndIsRejected()
// schedule("2026-12-21", "2026-12-20", "[1]") → 422, $.code "START_DATE_AFTER_END_DATE", errors[0].field "startDate"; trips() = 0
@Test void startAndEndOnTheSameDayIsAllowed()
// schedule("2026-12-21", "2026-12-21", "[1]") → 201, một chuyến (21/12/2026 là thứ Hai)
```

Trong `rangeAndDaysAreValidated` bỏ dòng ngày đảo ngược; dòng quá 62 ngày vẫn là field `endDate`.

- [ ] **Step 2: Viết test frontend**

```ts
it('ngày bắt đầu sau ngày kết thúc thì báo ngay và không gọi API')
// Lặp theo lịch, Từ ngày 2030-12-20, Đến ngày 2030-12-10 → ô "Từ ngày" có lỗi START_AFTER_END trước khi bấm gửi,
// không hiện "Sẽ tạo 0 chuyến nháp."; bấm "Tạo lịch" → không có POST /trip-schedules
it('sửa lại ngày thì hết báo lỗi')             // đổi Đến ngày thành 2030-12-27 → lỗi biến mất
it('chuyển về Một ngày thì ngày kết thúc cũ không chặn') // có lỗi, chọn "Một ngày", điền đủ → POST /trips được gọi
```

Trong `lỗi nhập liệu của lịch hiện tiếng Việt`: mã `START_DATE_AFTER_END_DATE` → `START_AFTER_END`; field `endDate` → `Lịch kéo dài tối đa 62 ngày.`

- [ ] **Step 3: Chạy** `.\mvnw.cmd -pl services/transport-service test "-Dtest=TripScheduleTest"` và `npx vitest run src/areas/provider/pages/TripFormPage.test.tsx` → các test mới FAIL.
- [ ] **Step 4: Viết mã.** Backend tách điều kiện: `startDate.isAfter(endDate)` → `FleetErrors.invalidReference(START_DATE_AFTER_END_DATE, "startDate", "The start date must not be after the end date.")`; quá 62 ngày → `VALIDATION_ERROR`, `endDate`, `"A schedule can span at most 62 days."`. Frontend: lỗi hiện dưới ô "Từ ngày" ngay khi cả hai ngày đã nhập và đang ở chế độ lặp; `problem()` trả về cùng thông báo.
- [ ] **Step 5: Chạy lại hai lệnh ở Step 3** → PASS.
- [ ] **Step 6: Commit** `feat: refuse a trip schedule that starts after it ends`.

### Task 6: Số liệu Tổng quan nhà xe

**Files:**
- Create: `T/provider/api/{ProviderOverviewController,ProviderOverviewResponse}.java`, `T/provider/infra/ProviderOverviewQueries.java`
- Modify: `TT/common/web/EndpointAccessTest.java`
- Test: `TT/provider/ProviderOverviewTest.java`

**Interfaces:**
- Produces: `GET /api/providers/me/overview` (PROVIDER) →

```java
record ProviderOverviewResponse(UUID providerId, String name, ProviderStatus status, Trips trips, Usage routes, Usage vehicles) {
    record Trips(int onSale, int saleClosed, int draft) {}
    record Usage(int active, int total) {}
}
```

- [ ] **Step 1: Viết test** (giờ cố định `FixedClockConfig.NOW`)

```java
@Test void newProviderHasOnlyZeros()   // ProviderFixtures.approvedProvider → name đúng, status "APPROVED", mọi số = 0
@Test void countsOnlyUpcomingTrips()
// ProviderTripFixtures: 2 ON_SALE, 1 SALE_CLOSED, 3 DRAFT ở tương lai; 1 ON_SALE và 1 DRAFT đã qua giờ; 1 CANCELLED ở tương lai
// → trips = {onSale 2, saleClosed 1, draft 3}
@Test void countsActiveRoutesAndVehicles()
// 1 tuyến ACTIVE, 1 INACTIVE; secondVehicle() chuyển INACTIVE → routes {1, 2}, vehicles {1, 2}
@Test void otherProvidersDoNotCount()  // hai ProviderTripFixtures → mỗi bên chỉ thấy số của mình
```

- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test "-Dtest=ProviderOverviewTest"` → FAIL.
- [ ] **Step 3: Viết một truy vấn** trên `provider p where p.id = :p` với các truy vấn con `count(*) filter (where …)`; chuyến lọc `departure_time > :now` lấy từ `Clock`.
- [ ] **Step 4: Khai báo endpoint** trong `EndpointAccessTest`, chạy `"-Dtest=ProviderOverviewTest,EndpointAccessTest"` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** `feat(transport): summarize a provider's trips, routes and vehicles`.

### Task 7: Kiểm tra lại toàn bộ backend

**Files:**
- Modify: `docs/coach-booking-design-plan/coach-booking-design.md` (bảng API: ba endpoint mới; `ward` của `Stop`), `base-backend/scripts/sprint1-smoke.mjs`

- [ ] **Step 1: Mở rộng script smoke.** Sau bước tạo sơ đồ từ mẫu: tạo sơ đồ tự tạo 2×2 có 3 ghế, đổi tên một ghế, tạo điểm dừng mới có `ward`; `check` rằng sơ đồ có 3 ghế và tên mới, điểm dừng trả đúng `ward`.
- [ ] **Step 2: Chạy** `.\mvnw.cmd verify` → `BUILD SUCCESS` cho mọi service.
- [ ] **Step 3: Chạy** `npm run verify` trong `base-frontend/` → xanh.
- [ ] **Step 4: Chạy thử trên stack local** (DB đã có dữ liệu cũ, để kiểm tra V7 và seed chạy trên dữ liệu thật): khởi động các service, `node scripts/sprint1-smoke.mjs` → mọi bước đạt; `GET /api/stops/suggestions?query=my dinh` trả `ward: "P. Từ Liêm"`.
- [ ] **Step 5: Commit** `docs: describe stop wards, custom seat layouts and the provider overview`.
