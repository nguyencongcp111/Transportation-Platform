# Review Bug Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sửa 9 lỗi đã được xác nhận bằng test khi rà soát mã nguồn sau Phase 1 lần 1.

**Architecture:** Không có endpoint, bảng hay thư viện mới. Mỗi lỗi được sửa ở đúng nơi sinh ra nó; riêng dữ liệu mà PostgreSQL không lưu được thì chặn một chỗ trong `GlobalExceptionHandler` của từng service. Hai lần gửi hồ sơ cùng lúc được xếp hàng bằng advisory lock theo người dùng.

**Tech Stack:** Java 21, Spring Boot 4.2, PostgreSQL 19, Testcontainers 2 · React 19, TypeScript, Mantine 9, Vitest.

**Spec:** không có spec riêng; bảng "Lỗi đã xác nhận" dưới đây là yêu cầu. Quy tắc gốc: `docs/coach-booking-design-plan/coach-booking-design.md` (dòng 654: khoá tài khoản) và quyết định B2 trong `docs/superpowers/plans/2026-12-23-ui-phase-1-backend.md` (so sánh phường).

## Lỗi đã xác nhận

Mỗi lỗi đều có một test tạm chạy ngày 2026-12-25 và thất bại như cột "Hiện tại".

| # | Mức | Lỗi | Hiện tại | Sau khi sửa | Task |
|---|---|---|---|---|---|
| 1 | **Cao** | Tài khoản đã khoá vẫn đổi được mật khẩu và nhận access token mới. Lặp lại trước khi token hết hạn thì giữ được quyền truy cập mãi, trái với quy định "tối đa 15 phút" | 200 | 403 `ACCOUNT_LOCKED` | 1 |
| 2 | Vừa | Tài xế gửi hồ sơ lần đầu hai lần cùng lúc | 201 + 500 | 201 + 200 | 2 |
| 3 | Vừa | Nhà xe gửi hồ sơ lần đầu hai lần cùng lúc: báo sai "mã số thuế đã được đăng ký" dù là của chính mình | 201 + 409 | 201 + 200 | 2 |
| 4 | Vừa | "Phương Liệt" và "Phường Phương Liệt" bị coi là hai phường, nên tạo được điểm dừng trùng | khác nhau | cùng một phường | 5 |
| 5 | Thấp | Ký tự NUL trong đăng nhập, tìm người dùng, gợi ý điểm dừng, hạng ghế, hồ sơ tài xế | 500 | 400 `MALFORMED_REQUEST` | 3 |
| 6 | Thấp | Ngày quá xa (`+300000-01-01`, `+999999999-12-31`) khi tìm chuyến, lọc chuyến, tạo chuyến | 500 | 422 `VALIDATION_ERROR` | 4 |
| 7 | Thấp | Số trang rất lớn khi tìm chuyến (`page * size` tràn `int`) | 500 | 200, trang rỗng | 4 |
| 8 | Thấp | Tạo sơ đồ ghế với hạng ghế của một tầng là `null` | 500 | 422 `VALIDATION_ERROR` | 4 |
| 9 | Thấp | Hai lỗi giao diện: `safeRedirect` chấp nhận đường dẫn có tab/xuống dòng trỏ ra trang khác; danh sách duyệt tài xế hiện mã `TAXI_4` | trả nguyên đường dẫn · `TAXI_4` | về trang mặc định · "Taxi 4 chỗ" | 6 |

Về lỗi 9: hàm có sai, nhưng hiện người dùng chưa bị đưa ra trang khác. Hai nơi gọi đều dùng `replace: true`, và `history.replaceState` từ chối địa chỉ khác trang (đã thử trong jsdom).

**Không phải lỗi, không sửa ở đây:**
- Tài khoản bị khoá còn sửa được hồ sơ tới khi token hết hạn: đúng thiết kế (dòng 654).
- Đăng nhập sai nhiều lần không bị giới hạn: tài liệu chưa quy định. Cần quyết định số lần, thời gian chờ và nơi lưu bộ đếm rồi mới làm, thành một task riêng.
- Lưu chuyến xong thì bộ lọc danh sách bị đặt lại: hành vi hiện có, chưa ai quyết định khác.

## Global Constraints

- Lệnh Maven chạy trong `base-backend/` bằng `.\mvnw.cmd`, cần Docker đang chạy. Frontend trong `base-frontend/`, cổng chất lượng `npm run verify`. **Không thêm dependency, không thêm hay sửa migration.**
- `detail` của lỗi viết tiếng Anh; giao diện hiện tiếng Việt theo `code`.
- Mã lỗi và cấu trúc Problem Details hiện có giữ nguyên.
- Làm trên nhánh `base`. Commit với đường dẫn cụ thể (`git commit -m "…" -- <paths>`; file mới thì `git add -- <paths>` trước), không đụng tới `docs/product/`, `docs/assets/`, `.idea/`, `docs/private/`. Không push. Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Viết tắt: `S` = `base-backend/services`; `I`, `T`, `R` = `S/{identity,transport,ride}-service/src/main/java/com/transportation/{identity,transport,ride}`; `IT`, `TT`, `RT` = thư mục test tương ứng; `F` = `base-frontend/src`.

## Review Focus

1. Tài khoản bị khoá rồi được mở khoá → đổi mật khẩu lại được bình thường (Task 1).
2. Hai nhà xe **khác nhau** gửi cùng mã số thuế cùng lúc → vẫn chỉ một hồ sơ được nhận, bên kia nhận `TAX_CODE_ALREADY_REGISTERED` (Task 2).
3. Lỗi database thật sự ngoài dự tính (vd. trùng khoá không ai bắt) → vẫn là 500 và có log, không bị đổi thành lỗi của người dùng (Task 3).
4. Gõ năm từng chữ số trong ô lọc ngày (`0002-12-20`, `0202-12-20`) → danh sách rỗng, không hiện lỗi (Task 4).
5. Đường dẫn quay lại có query và hash (`/provider/trips?from=2026-12-20#ghe`) → giữ nguyên sau đăng nhập (Task 6).

---

### Task 1: Tài khoản bị khoá không đổi được mật khẩu

**Files:**
- Modify: `I/auth/domain/AuthService.java` (`changePassword`)
- Test: `IT/user/MeControllerTest.java`

- [ ] **Step 1: Viết test** (dùng `register()` sẵn có của lớp; thêm `JdbcTemplate jdbc` nếu lớp chưa có)

```java
ResultActions changePassword(Account account, String current, String next) throws Exception {
    return mvc.perform(post("/api/users/me/password").header("Authorization", "Bearer " + account.accessToken())
            .contentType(APPLICATION_JSON)
            .content("{\"currentPassword\":\"%s\",\"newPassword\":\"%s\"}".formatted(current, next)));
}

@Test
void lockedAccountCannotChangePassword() throws Exception {
    Account account = register();
    jdbc.update("update users set status = 'LOCKED' where email = ?", account.email());
    changePassword(account, "Secret123", "NewSecret456")
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.code").value("ACCOUNT_LOCKED"))
            .andExpect(jsonPath("$.accessToken").doesNotExist());

    jdbc.update("update users set status = 'ACTIVE' where email = ?", account.email());
    changePassword(account, "Secret123", "NewSecret456").andExpect(status().isOk());
}
```

Lần gọi thứ hai cũng chứng minh mật khẩu cũ chưa bị đổi trong lúc bị khoá.

- [ ] **Step 2: Chạy, thấy thất bại**

Run: `.\mvnw.cmd -pl services/identity-service test "-Dtest=MeControllerTest"`
Expected: FAIL, `Status expected:<403> but was:<200>`

- [ ] **Step 3: Sửa `AuthService`**

Tách kiểm tra đang lặp ở `login` và `registerAsDriver` thành `private static void requireActive(User user)` (ném 403 `ACCOUNT_LOCKED`, detail `"The account is locked."`), dùng ở cả ba nơi. Trong `changePassword`, gọi nó ngay sau khi tìm thấy user, **trước** khi so mật khẩu. `refresh` giữ nguyên.

- [ ] **Step 4: Chạy lại** cùng lệnh, thêm `AuthControllerTest` nếu có. Expected: PASS.

- [ ] **Step 5: Commit** `fix(identity): refuse a password change while the account is locked`

---

### Task 2: Gửi hồ sơ lần đầu hai lần cùng lúc

**Files:**
- Modify: `R/driver/domain/DriverProfileService.java`, `T/provider/domain/ProviderApplicationService.java`
- Test: Create `RT/driver/DriverSubmitRaceTest.java`, `TT/provider/ProviderSubmitRaceTest.java`

Hai lớp test **không** dùng `@Transactional`: mỗi luồng cần transaction riêng. Chú thích lớp chép từ `DriverProfileTest` và `TripScheduleTest`.

- [ ] **Step 1: Viết test cho transport** (`support/Race` có sẵn)

```java
Callable<ResultActions> submit(UUID user, String taxCode) {
    return () -> mvc.perform(put("/api/providers/me/application")
            .header("Authorization", TestTokens.bearer(user, "customer"))
            .contentType(APPLICATION_JSON).content(ProviderRequests.application("Nhà xe", taxCode)));
}

@RepeatedTest(5)
void sameUserSubmittingTwiceKeepsOneApplication() throws Exception {
    UUID user = UUID.randomUUID();
    String taxCode = ProviderRequests.taxCode();
    assertThat(Race.statuses(List.of(submit(user, taxCode), submit(user, taxCode))))
            .containsExactlyInAnyOrder(201, 200);
    assertThat(jdbc.queryForObject("select count(*) from provider where applicant_user_id = ?", Integer.class, user))
            .isEqualTo(1);
}

@RepeatedTest(5)
void twoUsersWithOneTaxCodeStillConflict() throws Exception {
    String taxCode = ProviderRequests.taxCode();
    assertThat(Race.statuses(List.of(submit(UUID.randomUUID(), taxCode), submit(UUID.randomUUID(), taxCode))))
            .containsExactlyInAnyOrder(201, 409);
}
```

- [ ] **Step 2: Viết test cho ride**

`sameUserSubmittingTwiceKeepsOneProfile` (`@RepeatedTest(5)`): hai luồng cùng `PUT /api/drivers/me` với một `DriverRequests.profile(plate)`, biển số `"30R-%05d".formatted(20000 + run.getCurrentRepetition())`. Xuất phát cùng lúc bằng `CountDownLatch` như `DriverReviewTest`. Kiểm tra status là `201, 200` (thứ tự bất kỳ) và bảng `driver` có đúng một dòng với `user_id` đó.

- [ ] **Step 3: Chạy, thấy thất bại**

Run: `.\mvnw.cmd -pl services/ride-service,services/transport-service test "-Dtest=DriverSubmitRaceTest,ProviderSubmitRaceTest" "-Dsurefire.failIfNoSpecifiedTests=false"`
Expected: ride FAIL với `[201, 500]`; transport `sameUser…` FAIL với `[201, 409]`, `twoUsers…` PASS.

- [ ] **Step 4: Xếp hàng theo người dùng**

Cả hai service nhận thêm `JdbcTemplate jdbc` qua constructor. Dòng đầu tiên của `submit`, trước mọi truy vấn khác:

```java
// One submission per user at a time: a double click becomes a resubmission instead of a second insert.
jdbc.query("select pg_advisory_xact_lock(hashtextextended(?, 0))", (RowCallbackHandler) row -> { },
        "driver-profile:" + userId);
```

Transport dùng tiền tố `"provider-application:"`. Khoá tự nhả khi transaction kết thúc, nên yêu cầu thứ hai đọc thấy hồ sơ vừa tạo và đi theo nhánh nộp lại (200). Các khối `catch` hiện có giữ nguyên.

- [ ] **Step 5: Chạy lại** lệnh Step 3, rồi `-Dtest=Driver*Test,Provider*Test`. Expected: PASS.

- [ ] **Step 6: Commit** `fix(backend): treat simultaneous first submissions as one application`

---

### Task 3: Dữ liệu database không lưu được trả về 400

**Files:**
- Modify: `{I,T,R}/common/error/GlobalExceptionHandler.java`, `base-backend/README.md` (bảng mã lỗi)
- Test: Create `{IT,TT,RT}/common/error/UnstorableInputTest.java`

booking-service không nằm trong task này: nó chỉ nhận dữ liệu từ transport-service.

- [ ] **Step 1: Viết test**, mỗi service một lớp `@SpringBootTest`, mọi trường hợp chờ `400` và `$.code` = `MALFORMED_REQUEST`. `\u0000` trong JSON là chuỗi thoát sáu ký tự (Java: `"\\u0000"`); trong query là ký tự thật (`"\u0000"`). Đặt nó **giữa** chuỗi, vì `trim()` bỏ ký tự này ở hai đầu.

| Service | Yêu cầu |
|---|---|
| identity | `POST /api/auth/login` với email `a\u0000b@mail.com` |
| identity | `GET /api/users?query=a\u0000b` bằng token admin (cách tạo: `UserAdminControllerTest`) |
| transport | `GET /api/stops/suggestions?query=a\u0000b` |
| transport | `POST /api/providers/me/seat-classes` với `{"name":"A\u0000B","amenities":[]}` |
| ride | `PUT /api/drivers/me` với `licenseNumber` = `GPLX\u00001` |

Thêm vào lớp của transport:

```java
@Test
void otherDatabaseErrorsStayServerErrors() {
    var duplicate = new DataIntegrityViolationException("x", new SQLException("duplicate", "23505"));
    var response = new GlobalExceptionHandler()
            .handleDataIntegrity(duplicate, new ServletWebRequest(new MockHttpServletRequest()));
    assertThat(response.getStatusCode().value()).isEqualTo(500);
}
```

`handleDataIntegrity` là package-private, nên test nằm cùng package `common.error`.

- [ ] **Step 2: Chạy, thấy thất bại**

Run: `.\mvnw.cmd -pl services/identity-service,services/ride-service,services/transport-service test "-Dtest=UnstorableInputTest"`
Expected: transport chưa biên dịch được (thiếu `handleDataIntegrity`); identity và ride FAIL, `expected:<400> but was:<500>`.

- [ ] **Step 3: Thêm vào cả ba handler**

`@ExceptionHandler(DataIntegrityViolationException.class) ResponseEntity<Object> handleDataIntegrity(DataIntegrityViolationException ex, WebRequest request)`:
- Lấy nguyên nhân gốc bằng `NestedExceptionUtils.getMostSpecificCause(ex)`. Nếu là `SQLException` có `getSQLState()` bắt đầu bằng `"22"` (nhóm "data exception" của SQL) → 400 `MALFORMED_REQUEST`, detail `"The request contains a value that cannot be stored."`, không ghi log lỗi.
- Còn lại → `handleUnexpected(ex, request)`.

- [ ] **Step 4: Chạy lại** lệnh Step 2. Expected: PASS.

- [ ] **Step 5: README** – đổi dòng `Service: JSON hỏng` thành `Service: JSON hỏng, hoặc giá trị database không lưu được (vd. ký tự NUL)`.

- [ ] **Step 6: Commit** `fix(backend): answer 400 for text the database cannot store`

---

### Task 4: Ngày, số trang và hạng ghế không hợp lệ (transport)

**Files:**
- Create: `T/common/validation/{SupportedDate,SupportedDateValidator}.java`, `TT/common/api/PageResponseTest.java`
- Modify: `T/common/api/PageResponse.java`, `T/trip/api/TripSearchController.java`, `T/trip/management/api/{TripManagementController,TripRequest,TripScheduleRequest}.java`, `T/fleet/api/CreateSeatLayoutRequest.java`
- Test: `TT/trip/TripSearchTest.java`, `TT/trip/management/{TripManagementTest,TripScheduleTest}.java`, `TT/fleet/SeatLayoutTest.java`

**Interfaces:**
- Produces: `@SupportedDate` trên `LocalDate`: hợp lệ khi `null` hoặc năm từ 1 đến 9999; message `"must be between 0001-01-01 and 9999-12-31"`. Khuôn mẫu: `I/common/validation/MaxUtf8Bytes`.

Cận dưới là năm 1 chứ không phải 2000, vì ô `<input type="date">` gửi đi cả những năm đang gõ dở.

- [ ] **Step 1: Viết test**

```java
class PageResponseTest {
    @Test
    void pageFarBeyondTheEndIsEmpty() {
        var page = PageResponse.of(List.of(1, 2, 3), Integer.MAX_VALUE, 100);
        assertThat(page.content()).isEmpty();
        assertThat(page.totalElements()).isEqualTo(3);
        assertThat(page.last()).isTrue();
    }
}
```

Các test qua API:

| Lớp | Test | Chờ |
|---|---|---|
| `TripSearchTest` | `date` = `+300000-01-01`, `+999999999-12-31` | 422, `$.errors[0].field` = `date` |
| `TripSearchTest` | `date` = `0002-12-20`, `9999-12-31` | 200, danh sách rỗng |
| `TripManagementTest` | `GET /api/providers/me/trips` với `from` = hai ngày xa ở trên | 422, field `from` |
| `TripManagementTest` | như trên với `to` | 422, field `to` |
| `TripManagementTest` | `from` = `0202-12-20`; `from` = `9999-12-31` | 200 |
| `TripManagementTest` | tạo chuyến `p.tripJson("+300000-01-01", "08:00")` | 422, field `departureDate` |
| `TripScheduleTest` | `schedule("+300000-01-01", "+300000-01-07", "[1]")` | 422, có field `startDate` và `endDate` |
| `SeatLayoutTest` | tạo từ `SLEEPER_36` với `"deckSeatClassIds":{"2":null}` | 422, `$.code` = `VALIDATION_ERROR` |

- [ ] **Step 2: Chạy, thấy thất bại**

Run: `.\mvnw.cmd -pl services/transport-service test "-Dtest=PageResponseTest,TripSearchTest,TripManagementTest,TripScheduleTest,SeatLayoutTest"`
Expected: `PageResponseTest` FAIL với `IndexOutOfBoundsException: fromIndex = -100`; các ngày xa và tầng `null` nhận 500 thay vì 422; các dòng chờ 200 đã PASS.

- [ ] **Step 3: Sửa**
  - `PageResponse.of`: `int from = (int) Math.min((long) page * size, total);`
  - Tạo `@SupportedDate` và gắn vào `date` (tìm chuyến), `from`, `to` (danh sách chuyến), `departureDate`, `startDate`, `endDate`.
  - `CreateSeatLayoutRequest`: `Map<Integer, @NotNull UUID> deckSeatClassIds`.

- [ ] **Step 4: Chạy lại** lệnh Step 2. Expected: PASS.

- [ ] **Step 5: Commit** `fix(transport): reject dates and seat classes the service cannot handle`

---

### Task 5: Nhận đúng phường tên bắt đầu bằng "Phương", "Xà"

**Files:**
- Modify: `T/catalog/domain/WardNames.java`
- Test: `TT/catalog/WardNamesTest.java`

Nguyên nhân: tiền tố được bỏ **sau** khi xoá dấu, lúc đó "Phương" và "Phường" đều thành `phuong`.

- [ ] **Step 1: Viết test**

```java
@ParameterizedTest
@CsvSource({"Phương Liệt,phuong liet", "Phường Phương Liệt,phuong liet", "P. Phương Mai,phuong mai",
        "Xà Phiên,xa phien", "Xã Xà Phiên,xa phien", "Phuong Hoang Mai,hoang mai", "XÃ BA VÌ,ba vi"})
void onlyTheRealPrefixIsRemoved(String ward, String key) {
    assertThat(WardNames.key(ward)).isEqualTo(key);
}

@Test
void decomposedAccentsGiveTheSameKey() {
    assertThat(WardNames.key(Normalizer.normalize("Phường Hoàng Mai", Normalizer.Form.NFD))).isEqualTo("hoang mai");
}
```

- [ ] **Step 2: Chạy, thấy thất bại**

Run: `.\mvnw.cmd -pl services/transport-service test "-Dtest=WardNamesTest"`
Expected: FAIL ở "Phương Liệt" (`liet`) và "Xà Phiên" (`phien`).

- [ ] **Step 3: Sửa `WardNames.key`**

Chuẩn hoá NFC, `strip()`, chữ thường (`Locale.ROOT`) → bỏ tiền tố → rồi mới `TextNormalizer.normalize`. Biểu thức tiền tố nhận dạng có dấu đúng và dạng không dấu:

```java
"^(?:(?:phường|phuong|xã|xa|thị\\s+trấn|thi\\s+tran|đặc\\s+khu|dac\\s+khu)\\s+|(?:p|x|tt)(?:\\.\\s*|\\s+))"
```

Giới hạn còn lại: gõ hoàn toàn không dấu "Phuong Liet" vẫn bị hiểu là phường "Liet", vì không có cách phân biệt.

- [ ] **Step 4: Chạy lại**, thêm `StopCreationTest`. Expected: PASS.

- [ ] **Step 5: Commit** `fix(transport): keep ward names that only look like a prefix`

---

### Task 6: Hai lỗi giao diện

**Files:**
- Modify: `F/app/safeRedirect.ts`, `F/areas/admin/pages/DriverReviewListPage.tsx`
- Test: `F/app/safeRedirect.test.ts`, `F/areas/admin/pages/DriverReviewListPage.test.tsx`

- [ ] **Step 1: Viết test**

Thêm vào bảng của `safeRedirect.test.ts`:

```ts
['/\t/other.example', '/'],
['/\n/other.example', '/'],
['/\r\\other.example', '/'],
['/provider/trips?from=2026-12-20#ghe', '/provider/trips?from=2026-12-20#ghe'],
```

Thêm vào `DriverReviewListPage.test.tsx` (`vehicleTypes` có sẵn trong `taxi/testData`):

```tsx
it('hiện tên loại xe thay cho mã', async () => {
  renderRoute('/admin/drivers', {
    signedInAs: 'admin',
    extra: (url) => (url.endsWith('/taxi/vehicle-types') ? json(vehicleTypes) : listing(url)),
  })
  expect(await screen.findByText('Taxi 4 chỗ')).toBeInTheDocument()
  expect(screen.queryByText('TAXI_4')).not.toBeInTheDocument()
})

it('không tải được loại xe thì vẫn hiện danh sách với mã', async () => {
  renderRoute('/admin/drivers', { signedInAs: 'admin', extra: listing })
  expect(await screen.findByText('Nguyễn Văn Tài')).toBeInTheDocument()
  expect(screen.getByText('TAXI_4')).toBeInTheDocument()
})
```

- [ ] **Step 2: Chạy, thấy thất bại**

Run: `npx vitest run src/app/safeRedirect.test.ts src/areas/admin/pages/DriverReviewListPage.test.tsx`
Expected: 3 dòng `other.example` và test "hiện tên loại xe" FAIL; còn lại PASS.

- [ ] **Step 3: Sửa**
  - `safeRedirect`: giữ điều kiện `startsWith('/')`; sau đó phân tích bằng `new URL(target, window.location.origin)` (lỗi phân tích → `fallback`). Khác `origin` → `fallback`; cùng `origin` → `pathname + search + hash`. Hai phép so `//` và `/\` không còn cần. Cập nhật chú thích của hàm.
  - `DriverReviewListPage`: gọi `useTaxiVehicleTypes()`, hiện `name` của loại có `code` trùng, không có thì hiện mã.

- [ ] **Step 4: Chạy lại** lệnh Step 2. Expected: PASS.

- [ ] **Step 5: Commit** `fix(frontend): tighten the sign-in redirect and show taxi type names`

---

### Task 7: Kiểm tra toàn bộ

- [ ] **Step 1:** `.\mvnw.cmd verify` trong `base-backend/`. Expected: `BUILD SUCCESS`, không test nào thất bại hay bị bỏ qua; tổng lớn hơn 642.
- [ ] **Step 2:** `npm run verify` trong `base-frontend/`. Expected: exit 0; tổng Vitest lớn hơn 322.
- [ ] **Step 3:** `git status --short` chỉ còn các file riêng của người dùng (`docs/product/`, `.idea/`, `docs/assets/`).
