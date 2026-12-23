# Sprint 1 Day 4 Implementation Plan (task 19, 20, 21)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khách lọc, sắp xếp và so sánh được các chuyến tìm thấy; Sprint 1 được kiểm thử lại toàn bộ và sửa các lỗi còn nợ trước buổi demo; quản trị viên tìm, khoá/mở khoá tài khoản và gán vai trò, có nhật ký.

**Architecture:** Tìm chuyến vẫn lấy mọi chuyến ứng viên của ngày rồi hỏi số ghế một lần; `transport-service` lọc và sắp xếp danh sách đó trong bộ nhớ, đồng thời trả `facets` để frontend dựng bộ lọc. So sánh chuyến nằm hoàn toàn ở frontend, dùng dữ liệu đã có trong kết quả tìm. Quản lý tài khoản mở rộng `/api/users` của `identity-service` và thêm một bảng nhật ký.

**Tech Stack:** Java 21, Spring Boot 4.2, Spring Data JPA, `NamedParameterJdbcTemplate`, Flyway, PostgreSQL 19, Testcontainers 2. Frontend: React 19, TypeScript, Mantine 9, TanStack Query, React Router, Vitest. Script smoke: Node.js 24, không thêm thư viện.

**Spec:**
- `docs/product/task-de-tai-transportation-platform.xlsx`, dòng STT 19, 20, 21 (kịch bản demo: STT 22).
- `docs/coach-booking-design-plan/coach-booking-design.md`: §2.1 (UCBus01), §8.2, §11.1, §12.2, §12.4.
- `docs/coach-booking-design-plan/provider-catalog-implementation-plan.md`: C1, C2, C8.
- `docs/backend-base-design-plan/backend-base-design.md`: §7.6 (phân trang), §8 (Problem Details).
- `docs/product/transportation-platform-phase-0-product-definition.md`: dòng 313 (thao tác quản trị nhạy cảm phải có phân quyền và nhật ký).

## Quyết định bổ sung (designer call)

### Task 19: lọc, sắp xếp, so sánh

| # | Quyết định |
|---|---|
| D1 | **Tham số tìm chuyến**, đều tuỳ chọn: `providerId` (lặp lại được, tối đa 50), `category` (`COACH`, `LIMOUSINE`), `departureFrom` và `departureTo` (`HH:mm`, giờ Việt Nam tại điểm đi, nửa khoảng `[from, to)`; thiếu `departureTo` = tới hết ngày), `priceMin` và `priceMax` (VND, tính cả hai đầu), `sort` |
| D2 | **"Loại xe" lọc theo `vehicle_type.category`** (C8), không theo tên loại xe, vì mỗi nhà xe tự đặt tên |
| D3 | **Khoảng giá** khớp khi **có ít nhất một hạng ghế** có giá trong khoảng. Chuyến có ghế thường 250.000 và VIP 400.000 vẫn khớp khoảng 300.000–500.000; thẻ chuyến hiện đủ giá từng hạng nên khách hiểu được lý do |
| D4 | **`sort`**: `DEPARTURE_ASC` (mặc định), `DEPARTURE_DESC`, `PRICE_ASC`, `PRICE_DESC`, `DURATION_ASC`. Giá so theo `priceFrom`. Bằng nhau thì theo giờ đi rồi `tripId`, để phân trang không lặp hay sót chuyến |
| D5 | **`facets`** tính trên các chuyến khớp điểm đi/đến, ngày, số khách, **trước** bộ lọc D1: `{totalTrips, providers: [{providerId, name, tripCount}], priceMin, priceMax}`. Nhà xe xếp theo tên. Không có chuyến → danh sách rỗng, hai giá là `null`. Nhờ đó chọn một nhà xe không làm các nhà xe khác biến mất khỏi bộ lọc |
| D6 | **Tham số sai** → `422 VALIDATION_ERROR`: `priceMin > priceMax`, giá âm, `departureFrom >= departureTo` |
| D7 | **Bộ lọc nằm trong URL** (`provider`, `category`, `time`, `priceMin`, `priceMax`, `sort`) để tải lại trang và nút Back giữ nguyên. Giá trị lạ trong URL bị bỏ qua. Tìm lại với điểm đi/đến mới thì bộ lọc về mặc định |
| D8 | **Khung giờ** ở giao diện: Rạng sáng 00:00–06:00, Buổi sáng 06:00–12:00, Buổi chiều 12:00–18:00, Buổi tối 18:00–24:00; chọn một |
| D9 | **So sánh**: chọn 2–3 chuyến, mở bảng đặt cạnh nhau. Lựa chọn giữ nguyên khi đổi bộ lọc, xoá khi đổi điều kiện tìm. Không gọi thêm API |

### Task 21: quản lý tài khoản (bonus)

| # | Quyết định |
|---|---|
| A1 | **Chỉ gán/gỡ được `admin` và `supporter`** (tài khoản nội bộ). `provider` và `driver` chỉ đến từ luồng duyệt hồ sơ: cấp tay thì tài khoản có vai trò nhưng không thuộc nhà xe nào và mọi thao tác đều bị từ chối. Muốn chặn một nhà xe hay tài xế thì khoá tài khoản. Vai trò khác → `422 ROLE_NOT_GRANTABLE` |
| A2 | **Không tự thao tác lên chính mình** → `409 CANNOT_CHANGE_OWN_ACCOUNT` |
| A3 | **Người thao tác được kiểm tra lại trong database**: khoá `FOR UPDATE` cả dòng người thao tác và người bị thao tác theo thứ tự id; người thao tác phải còn `ACTIVE` và còn vai trò `ADMIN` → nếu không `403 FORBIDDEN`. Cùng với A2, luôn còn ít nhất một quản trị viên, kể cả khi hai người khoá nhau cùng lúc |
| A4 | **Khoá** cần lý do (1–500 ký tự), thu hồi mọi refresh token (`ACCOUNT_LOCKED`). Access token đã phát còn dùng được tới khi hết hạn, **tối đa 15 phút**, vì các service tự xác minh token. Giao diện ghi rõ điều này. Chuyến đang bán của nhà xe bị khoá vẫn bán bình thường |
| A5 | **Gọi lặp** (khoá người đã khoá, gán vai trò đã có) → `200`, không đổi gì, không ghi nhật ký |
| A6 | **Gỡ vai trò cuối cùng** thì tài khoản được giữ lại vai trò `customer`, để không có tài khoản không vai trò |
| A7 | **Nhật ký** `user_audit_log` ghi trong cùng transaction với thay đổi, chỉ thêm, không có API sửa/xoá |
| A8 | **`User` dùng `@DynamicUpdate`.** Hiện Hibernate ghi lại mọi cột, nên một người sửa hồ sơ đúng lúc bị khoá sẽ vô tình ghi `status` về `ACTIVE` |

### Task 20: kiểm thử và sửa lỗi

| # | Quyết định |
|---|---|
| K1 | **Bảng phân quyền có tự kiểm tra độ phủ**: test liệt kê mọi endpoint của transport-service từ Spring; endpoint mới chưa được phân loại làm test đỏ |
| K2 | **Test cho hành vi đã có** sẽ xanh ngay lần đầu. Phải chứng minh test có tác dụng: tạm phá đúng điều kiện nó bảo vệ, thấy đỏ, rồi hoàn nguyên. Không commit bản phá |
| K3 | **Sửa các lỗi nhỏ còn nợ của task 18** mà người dùng gặp được khi demo (Task 5, 6). Hai mục "Ghi chú cho Sprint 3" trong `trip-management-implementation-plan.md` vẫn để Sprint 3, vì cần chức năng huỷ chuyến |
| K4 | **Script smoke** chạy kịch bản demo trên stack thật, dùng lại được cho Sprint 2, 3. Chỉ chạy với `localhost` hoặc `127.0.0.1` |

## Global Constraints

- Backend trong `base-backend/`, Maven chạy bằng `.\mvnw.cmd`, cần Docker. Frontend trong `base-frontend/`, cổng chất lượng `npm run verify`. **Không thêm dependency.**
- Không sửa migration đã có. Migration mới duy nhất: identity `V4__user_audit_log.sql`.
- Phân trang `{content, page, size, totalElements, totalPages, first, last}`; tiền là số nguyên VND; lỗi theo Problem Details có `code`, `requestId`; `detail` tiếng Anh, giao diện hiện tiếng Việt theo `code`.
- Id thuộc nhà xe khác: ở path → `404`, ở body → `422` có `field` (C2).
- Thời gian lấy từ bean `Clock`; ngày giờ tìm kiếm theo `transport.search.zone` (`Asia/Ho_Chi_Minh`). Không giữ transaction khi gọi HTTP.
- Frontend: import `app → areas → shared`, các area không import nhau.
- Commit bằng `git commit -- <paths>` (có thay đổi staged không liên quan của người dùng); không commit `docs/private/`, `.idea/`. Message kết thúc bằng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Không push khi chưa được đồng ý.

## Review Focus

1. **Bộ lọc loại hết chuyến** → khách thấy "Không có chuyến khớp bộ lọc" và nút "Xoá bộ lọc", bộ lọc vẫn hiện; không bị hiểu nhầm là ngày đó không có chuyến. *(Task 2: `bộ lọc loại hết chuyến thì cho xoá bộ lọc`)*
2. **Booking-service tắt khi đang lọc** → vẫn lọc và sắp xếp được, số ghế "Chưa rõ". *(Task 1: `filtersStillWorkWhenBookingIsDown`)*
3. **Tài khoản bị khoá đúng lúc người đó đang lưu hồ sơ** → vẫn bị khoá. *(Task 7: `profileUpdateDoesNotUndoALock`)*
4. **Hai quản trị viên khoá hoặc gỡ quyền nhau cùng lúc** → đúng một người thành công, hệ thống còn ít nhất một quản trị viên. *(Task 7: `twoAdminsLockingEachOtherLeaveOneActive`)*
5. **Tìm tài khoản với ký tự `%` hoặc `_`** (rất hay có trong email) → khớp đúng ký tự đó, không trả về mọi tài khoản. *(Task 7: `searchTreatsWildcardsLiterally`)*

---

## Tổng quan

| Phần | Task | Kết quả |
|---|---|---|
| A. Lọc, sắp xếp, so sánh (STT 19) | 1–3 | API lọc; bộ lọc trên trang kết quả; hạng ghế, tiện ích và bảng so sánh |
| B. Kiểm thử, sửa lỗi (STT 20) | 4–6 | Bảng phân quyền, tranh chấp lịch xe; sửa lỗi backend; sửa lỗi giao diện |
| C. Quản lý tài khoản (STT 21, bonus) | 7–8 | API và nhật ký; trang quản trị |
| D. Hồi quy trước demo (STT 20) | 9 | Script smoke, chạy lại toàn bộ, tài liệu |

**Phụ thuộc:** `1 → 2 → 3`; `7 → 8`; tất cả `→ 9`. Ba phần A, B, C không chạm file của nhau. **Nếu thiếu thời gian, bỏ phần C**: phần D vẫn chạy được, chỉ bỏ bước có ghi "(phần C)".

Viết tắt: `T`/`TT` = `base-backend/services/transport-service/src/{main,test}/java/com/transportation/transport`; `I`/`IT` = `base-backend/services/identity-service/src/{main,test}/java/com/transportation/identity`; `C` = `base-frontend/src/areas/customer`; `P` = `base-frontend/src/areas/provider`; `AD` = `base-frontend/src/areas/admin`.

---

## Phần A – Lọc, sắp xếp, so sánh (STT 19)

### Task 1: transport – Lọc, sắp xếp và facets

**Files:**
- Create: `T/trip/domain/TripFilter.java`, `T/trip/domain/TripSort.java`, `T/trip/api/TripSearchResponse.java`
- Modify: `T/trip/api/TripSearchController.java`, `T/trip/api/TripSearchItem.java`, `T/trip/domain/TripSearchService.java`, `T/trip/infra/TripSearchRepository.java`
- Test: `TT/trip/TripFilterTest.java`, `TT/trip/TripSearchFilterTest.java`; `TripSearchTest` phải xanh mà không sửa

**Interfaces:**
- Produces:
  - `TripSearchItem` thêm `String vehicleTypeName`, `VehicleCategory vehicleCategory` (enum có sẵn của package `fleet`), `List<SeatClassFare> seatClasses` (kiểu có sẵn trong `TripDetailResponse`, xếp theo giá tăng dần).
  - `TripFilter(Set<UUID> providerIds, VehicleCategory category, LocalTime departureFrom, LocalTime departureTo, Long priceMin, Long priceMax)`, `boolean matches(TripSearchItem trip, ZoneId zone)`; trường `null` hoặc tập rỗng = không lọc.
  - `TripSort` enum theo D4, `Comparator<TripSearchItem> comparator()`.
  - `TripSearchResponse`: các trường phân trang ở cấp ngoài cùng như cũ, thêm `Facets facets(int totalTrips, List<ProviderFacet> providers, Long priceMin, Long priceMax)`.

- [ ] **Step 1: Viết test thất bại** `TripFilterTest` (không cần Spring), dựng `TripSearchItem` có hai hạng 250.000 và 400.000, giờ đi `01:00Z` (08:00 Việt Nam):
  - `emptyFilterMatchesEverything`.
  - `priceMatchesAnySeatClass`: `[300_000, 500_000]` khớp; `[260_000, 390_000]` không khớp; `[250_000, 250_000]` khớp.
  - `timeWindowIsHalfOpenInVietnamTime`: `08:00–12:00` khớp; `06:00–08:00` không khớp; `06:00–null` khớp.
  - `categoryAndProvider`: sai loại xe hoặc nhà xe không nằm trong tập → không khớp.
- [ ] **Step 2: Viết test thất bại** `TripSearchFilterTest`, dựng như `TripSearchTest` (`StubBooking`, clock cố định) với hai `CatalogFixtures`. Nhà xe thứ hai phải dùng chung điểm dừng với nhà xe thứ nhất: thêm `CatalogFixtures.createSharingStops(CatalogFixtures other, String category)` vào `TT/support/CatalogFixtures.java`.
  - `filtersByProviderKeepsAllProvidersInFacets`: lọc nhà xe 1 → `totalElements` = 1, `facets.providers.length()` = 2, `facets.totalTrips` = 2.
  - `filtersByCategoryTimeAndPrice`: mỗi tham số loại đúng chuyến còn lại.
  - `sortsAndBreaksTiesByDepartureThenId`: 25 chuyến cùng giá, `sort=PRICE_ASC&size=20`, hai trang gộp lại có đúng 25 `tripId` khác nhau, theo giờ tăng dần.
  - `sortsByEachKey`: với hai chuyến khác giá, giờ, thời lượng, mỗi giá trị `sort` cho đúng thứ tự.
  - `returnsSeatClassesWithAmenities`: `$.content[0].seatClasses[0].name` = `Giường nằm`, `.price` = 250000, `.amenities` = `Wifi, nước uống`; `$.content[0].vehicleCategory` = `COACH`.
  - `facetsRespectPassengersButNotFilters`: chuyến không đủ ghế không được tính vào `facets.totalTrips`.
  - `filtersStillWorkWhenBookingIsDown`: `booking.down(true)`, lọc theo nhà xe → 1 chuyến, `availabilityKnown` = false.
  - `invalidFiltersAreRejected`: `priceMin=2&priceMax=1`, `priceMin=-1`, `departureFrom=12:00&departureTo=12:00` → `422`, `code` = `VALIDATION_ERROR`; `sort=FOO` → 4xx, không phải `500`.
- [ ] **Step 3: Chạy** `.\mvnw.cmd -pl services/transport-service test "-Dtest=TripFilterTest,TripSearchFilterTest"` → FAIL (chưa biên dịch được).
- [ ] **Step 4: Implement.** `CANDIDATES` join thêm `vehicle`, `vehicle_type`. Giá các hạng ghế đọc bằng **một** truy vấn cho mọi chuyến ứng viên (`trip_id = any(:ids)`), không truy vấn theo từng chuyến. Thứ tự trong `search`: ứng viên → số ghế → lọc theo số khách → `facets` → `TripFilter` → `TripSort` → phân trang.
- [ ] **Step 5: Chạy** `.\mvnw.cmd -pl services/transport-service verify` → `BUILD SUCCESS`, `TripSearchTest` xanh.
- [ ] **Step 6: Commit** `feat(transport): filter and sort trip search with facets`

### Task 2: customer – Bộ lọc và sắp xếp trên trang kết quả

**Files:**
- Create: `C/trips/tripFilters.ts`, `C/trips/TripFilters.tsx`, `C/trips/tripFilters.test.ts`
- Modify: `C/trips/types.ts`, `C/trips/api.ts`, `C/trips/testData.ts`, `C/pages/SearchResultsPage.tsx`
- Test: `C/pages/SearchResultsPage.test.tsx`

**Interfaces:**
- Consumes: Task 1 (tham số D1, `facets`).
- Produces:
  - `tripFilters.ts`: `type TripFilterValues = { providers: string[]; category: VehicleCategory | null; time: TimeWindow | null; priceMin: number | null; priceMax: number | null; sort: TripSort }`; `readFilters(params: URLSearchParams): TripFilterValues`; `writeFilters(params: URLSearchParams, values: TripFilterValues): URLSearchParams` (giữ nguyên tham số khác, bỏ giá trị mặc định); `filterCount(values): number` (không tính `sort`); `toApiParams(values): [string, string][]`; `TIME_WINDOWS` theo D8, khoá `night`, `morning`, `afternoon`, `evening`.
  - `<TripFilters values facets onChange />`.
  - `useTripSearch(params: TripSearchParams, filters: TripFilterValues)`.
  - Kiểu `TripSearchItem` thêm `vehicleTypeName`, `vehicleCategory`, `seatClasses: SeatClassFare[]`; `SearchPage = Page<TripSearchItem> & { facets: TripFacets }`. `testData.page()` nhận thêm `facets`, mặc định tính từ `content`.

- [ ] **Step 1: Viết test thất bại** `tripFilters.test.ts`:
  - `đọc và ghi URL giữ nguyên giá trị`: `readFilters(writeFilters(new URLSearchParams('origin=a'), v))` bằng `v`, và còn `origin=a`.
  - `bỏ qua giá trị lạ trong URL`: `category=PLANE&time=x&priceMin=abc&priceMax=-5&sort=x` → giá trị mặc định.
  - `khung giờ buổi tối không gửi departureTo`: `toApiParams` có `departureFrom=18:00`, không có `departureTo`.
- [ ] **Step 2: Viết test thất bại** trong `SearchResultsPage.test.tsx`:
  - `chọn nhà xe gọi lại API và ghi vào URL`: chọn checkbox "Nhà xe Demo Bắc Nam (1)" → lần gọi cuối có `providerId=p1`, URL có `provider=p1`.
  - `mở lại từ URL thì áp dụng ngay bộ lọc`: URL có `category=LIMOUSINE&sort=PRICE_ASC` → lần gọi **đầu tiên** đã có hai tham số đó.
  - `khung giờ và sắp xếp gửi đúng tham số`: chọn "Buổi sáng", "Giá thấp nhất" → `departureFrom=06:00&departureTo=12:00&sort=PRICE_ASC`.
  - `giá từ lớn hơn giá đến thì báo lỗi và không gọi API`: hiện "Giá từ không được lớn hơn giá đến.".
  - `bộ lọc loại hết chuyến thì cho xoá bộ lọc`: `content` rỗng, `facets.totalTrips` = 3 → "Không có chuyến khớp bộ lọc"; bấm "Xoá bộ lọc" → gọi lại không còn tham số lọc.
  - Test cũ `không có chuyến → trạng thái rỗng` giữ nguyên (`facets.totalTrips` = 0).
- [ ] **Step 3: Chạy** `npx vitest run src/areas/customer` → các test mới FAIL.
- [ ] **Step 4: Implement.** Ô giá áp dụng khi rời ô hoặc nhấn Enter, không gọi API theo từng phím. Query dùng `placeholderData: keepPreviousData` để danh sách và bộ lọc không nháy khi đổi bộ lọc. Dưới breakpoint `sm`, bộ lọc nằm trong `Collapse` với nút "Bộ lọc (2)". Khi API lỗi, bộ lọc vẫn hiện phía trên thông báo lỗi. Nhãn sắp xếp: "Giờ đi sớm nhất", "Giờ đi muộn nhất", "Giá thấp nhất", "Giá cao nhất", "Thời gian đi ngắn nhất".
- [ ] **Step 5: Chạy** `npm run verify` → pass.
- [ ] **Step 6: Commit** `feat(frontend): filter and sort trip results`

### Task 3: customer – Hạng ghế, tiện ích và so sánh chuyến

**Files:**
- Create: `C/trips/compareTrips.ts`, `C/trips/compareTrips.test.ts`, `C/trips/CompareTrips.tsx`
- Modify: `C/trips/TripCard.tsx`, `C/pages/SearchResultsPage.tsx`
- Test: `C/pages/SearchResultsPage.test.tsx`

**Interfaces:**
- Consumes: Task 2 (`TripSearchItem.seatClasses`, `vehicleTypeName`, `vehicleCategory`).
- Produces: `MAX_COMPARE = 3`; `amenitiesOf(trip: TripSearchItem): string[]` (tách theo dấu phẩy, bỏ khoảng trắng và mục trùng); `highlights(trips): { cheapest: string[]; fastest: string[] }` (danh sách `tripId`, bằng nhau thì đều được đánh dấu; tất cả bằng nhau thì rỗng); `<TripCard trip compared compareDisabled onCompareChange />`; `<CompareTrips trips onRemove onClear />`.

Nội dung:
- Thẻ chuyến thêm: loại xe, nhãn "Limousine" khi `vehicleCategory` là `LIMOUSINE`, từng hạng ghế kèm giá, tiện ích.
- Checkbox "So sánh" trên thẻ. Có từ 1 chuyến được chọn thì hiện thanh "Đã chọn N chuyến" với nút "So sánh" (bật từ 2) và "Bỏ chọn".
- Bảng so sánh trong `Modal`: nhà xe, loại xe, giờ đi → giờ đến, thời gian đi (nhãn "Nhanh nhất"), giá từ (nhãn "Rẻ nhất"), hạng ghế và giá, tiện ích, ghế trống, nút "Xem chi tiết".

- [ ] **Step 1: Viết test thất bại** `compareTrips.test.ts`: `gộp tiện ích không trùng` ("Wifi, nước uống" và "Wifi, chăn" → `['Wifi', 'nước uống', 'chăn']`); `đánh dấu rẻ nhất và nhanh nhất`; `bằng nhau hết thì không đánh dấu`.
- [ ] **Step 2: Viết test thất bại** trong `SearchResultsPage.test.tsx`:
  - `thẻ chuyến hiện hạng ghế, giá và tiện ích limousine`.
  - `so sánh hai chuyến cạnh nhau`: chọn hai chuyến, bấm "So sánh" → dialog có tên cả hai nhà xe, "Rẻ nhất", "Nhanh nhất".
  - `chỉ chọn tối đa ba chuyến`: chọn ba → checkbox của chuyến thứ tư bị khoá.
  - `đổi bộ lọc vẫn giữ chuyến đã chọn`: chọn một chuyến, đổi sắp xếp → vẫn "Đã chọn 1 chuyến".
- [ ] **Step 3: Chạy** `npx vitest run src/areas/customer` → FAIL.
- [ ] **Step 4: Implement.** `SearchResultsPage` giữ nguyên đối tượng chuyến đã chọn trong state (không chỉ id, vì chuyến có thể không còn trong kết quả lọc), khởi tạo lại bằng `key` ghép từ điểm đi, điểm đến, ngày, số khách.
- [ ] **Step 5: Chạy** `npm run verify` → pass.
- [ ] **Step 6: Commit** `feat(frontend): show seat classes and compare trips side by side`

---

## Phần B – Kiểm thử và sửa lỗi (STT 20)

### Task 4: transport – Bảng phân quyền và tranh chấp lịch xe

**Files:**
- Create: `TT/common/web/EndpointAccessTest.java`, `TT/provider/ProviderIsolationTest.java`
- Modify: `TT/trip/management/TripScheduleTest.java`, `TT/trip/management/TripManagementTest.java`

**Interfaces:** Consumes: `RequestMappingHandlerMapping`, `TestTokens`, `ProviderTripFixtures`, mẫu test đồng thời `concurrentTripsForOneVehicleOnlyOneWins`.

- [ ] **Step 1: Viết `EndpointAccessTest`.** Một bảng liệt kê từng endpoint: method, path, body hợp lệ tối thiểu, nhóm. Nhóm: `PUBLIC` (3 endpoint đọc công khai), `SIGNED_IN` (`/api/providers/me/application`), `ADMIN` (4 endpoint duyệt hồ sơ), `PROVIDER` (phần còn lại, gồm cả `POST /api/stops`).
  - `everyEndpointIsClassified`: tập (method, path) lấy từ `RequestMappingHandlerMapping`, chỉ tính path bắt đầu bằng `/api/` và bỏ các controller nằm trong mã test, bằng đúng tập trong bảng.
  - `anonymousIsRejected`: mọi endpoint ngoài `PUBLIC` → `401`.
  - `customerCannotUseProviderOrAdminEndpoints` → `403`. `providerCannotUseAdminEndpoints` → `403`.
  - `staffOfUnapprovedProviderIsDenied`: nhà xe `PENDING`, token vai trò `provider`, mọi endpoint nhóm `PROVIDER` → `403 PROVIDER_ACCESS_DENIED`. Đây là yêu cầu "chỉ nhà xe đã duyệt mới được mở bán".
- [ ] **Step 2: Viết `ProviderIsolationTest`.** Hai nhà xe đã duyệt; nhà xe B dùng id của nhà xe A.
  - `foreignIdsInPathAre404`: đọc và sửa tuyến, xe, sơ đồ ghế, hạng ghế, loại xe, chuyến; đổi trạng thái tuyến, xe; xoá, mở bán, đóng bán chuyến → `404`. Sau đó dữ liệu của A không đổi.
  - `listsOnlyShowOwnData`: mọi endpoint danh sách của B không chứa id nào của A.
- [ ] **Step 3: Thêm test tranh chấp:** `TripScheduleTest.concurrentScheduleAndTripOnlyOneWins` (lịch lặp và chuyến lẻ trùng một ngày, chạy hai luồng) và `TripManagementTest.concurrentMovesToTheSameTimeOnlyOneWins` (hai chuyến khác giờ cùng được sửa về một giờ) → đúng một request thành công, request kia `409 VEHICLE_SCHEDULE_CONFLICT`.
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/transport-service test "-Dtest=EndpointAccessTest,ProviderIsolationTest,TripScheduleTest,TripManagementTest"`. Test đỏ là lỗi thật: sửa mã chính, không nới test.
- [ ] **Step 5: Chứng minh test có tác dụng (K2).** Lần lượt, mỗi lần hoàn nguyên ngay: bỏ `@PreAuthorize` của một controller → `EndpointAccessTest` đỏ; bỏ điều kiện `provider_id` trong một truy vấn của `VehicleQueries` → `ProviderIsolationTest` đỏ; bỏ khoá dòng xe trong `TripPlanner` → test tranh chấp đỏ. `git diff` của mã chính phải rỗng sau bước này (trừ lỗi thật đã sửa ở Step 4).
- [ ] **Step 6: Commit** `test(transport): cover access per role and provider, and vehicle races`

### Task 5: transport – Sửa lỗi mở bán còn nợ

**Files:**
- Modify: `T/inventory/infra/BookingInventoryClient.java`, `T/trip/domain/TripOpeningPreparation.java`, `T/trip/infra/TripOpeningQueries.java`
- Test: `TT/trip/TripSaleTest.java`, `TT/trip/OpeningFreezeTest.java`

- [ ] **Step 1: Viết test thất bại:**
  - `TripSaleTest.rejectedOrUnreadableBookingRepliesAre503` (tham số hoá `401`, `404`, `422`, `200` với body `not json`): mở bán → `503 BOOKING_UNAVAILABLE`, không phải `500`. Với đổi trạng thái bán, chỉ kiểm tra ba mã lỗi, vì phản hồi `200` không được đọc body.
  - `OpeningFreezeTest.retrySucceedsAfterRouteOrVehicleIsRetired`: booking tắt, mở bán → `503`; đặt tuyến và xe `INACTIVE` bằng API; booking bật lại, mở bán → `200 ON_SALE`.
  - `OpeningFreezeTest.retryIgnoresAConflictCreatedLater`: chuyến đang chờ mở bán, một chuyến nháp khác của cùng xe bị kéo dài thành chồng giờ → mở bán lại chuyến đang chờ thành công; mở bán chuyến kia → `409`, `reason` = `VEHICLE_CONFLICT`.
- [ ] **Step 2: Chạy** `.\mvnw.cmd -pl services/transport-service test "-Dtest=TripSaleTest,OpeningFreezeTest"` → các test mới FAIL.
- [ ] **Step 3: Implement.** `BookingInventoryClient`: sau nhánh `Conflict`, bắt `HttpClientErrorException` (ghi log `ERROR` kèm mã, vì là lỗi cấu hình) rồi `RestClientException`, đều thành `BookingUnavailableException`. `freeze`: `TripForOpening` thêm `boolean openingStarted`; khi đã `true` thì bỏ qua kiểm tra tuyến, xe đang dùng và trùng lịch, giữ các kiểm tra còn lại. Lý do: booking có thể đã nhận cấu hình này, và chuyến đã đóng băng được coi như đang bán.
- [ ] **Step 4: Chạy** `.\mvnw.cmd -pl services/transport-service verify` → `BUILD SUCCESS`.
- [ ] **Step 5: Commit** `fix(transport): let a pending opening always be retried`

### Task 6: provider – Sửa lỗi giao diện chuyến xe còn nợ

**Files:**
- Modify: `P/pages/TripListPage.tsx`, `P/pages/TripFormPage.tsx`, `P/trips/tripErrors.ts`, `P/trips/tripRules.ts`
- Test: `P/pages/TripListPage.test.tsx`, `P/pages/TripFormPage.test.tsx`

**Interfaces:** Produces: `futureScheduleDates(start, end, isoDays, time, now?: Date): string[]` trong `tripRules.ts`, bỏ các lần chạy không còn ở tương lai theo giờ Việt Nam (`+07:00`).

- [ ] **Step 1: Viết test thất bại:**
  - `trang vượt quá số trang thì về trang cuối`: URL `page=1`, server trả `content` rỗng, `totalPages` = 1, `totalElements` = 20 → trang tự gọi lại `page=0`.
  - `huỷ xác nhận xoá`: bấm "Xoá" → hiện "Xác nhận xoá" và "Không xoá"; "Không xoá" đưa về trạng thái cũ, không gọi `DELETE`. Nút tại đúng vị trí nút "Xoá" cũ phải là "Không xoá", để bấm đúp không xoá nhầm.
  - `nhãn chọn tất cả nói rõ phạm vi`: "Chọn tất cả chuyến nháp trên trang này".
  - `lỗi nhập liệu hiện tiếng Việt` cho `to`, `endDate`, `daysOfWeek`: "Đến ngày phải từ ngày bắt đầu trở đi và cách tối đa 92 ngày." (`to`, bộ lọc danh sách, `MAX_RANGE_DAYS`); "Đến ngày phải từ ngày bắt đầu trở đi và cách tối đa 62 ngày." (`endDate`, lịch lặp); "Không còn chuyến nào ở tương lai trong các ngày đã chọn." (`daysOfWeek`).
  - `số chuyến xem trước bỏ giờ đã qua`.
  - `không tải được tuyến hoặc xe thì báo lỗi và cho thử lại`; `chưa có tuyến hoặc xe thì dẫn tới trang tạo` (link `/provider/routes/new`, `/provider/vehicles`).
- [ ] **Step 2: Chạy** `npx vitest run src/areas/provider/pages/TripListPage.test.tsx src/areas/provider/pages/TripFormPage.test.tsx` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Chạy** `npm run verify` → pass.
- [ ] **Step 5: Commit** `fix(frontend): clear up trip list and form edge cases`

---

## Phần C – Quản lý tài khoản (STT 21, bonus)

### Task 7: identity – Tìm, khoá/mở khoá, gán vai trò, nhật ký

**Files:**
- Create: `base-backend/services/identity-service/src/main/resources/db/migration/V4__user_audit_log.sql`, `I/user/domain/UserAdminService.java`, `I/user/domain/UserAuditEntry.java`, `I/user/domain/UserAuditAction.java`, `I/user/infra/UserAuditRepository.java`, `I/user/api/AdminUserResponse.java`, `I/user/api/UserAuditResponse.java`, `I/user/api/LockUserRequest.java`
- Modify: `I/user/api/UserAdminController.java`, `I/user/domain/User.java`, `I/user/domain/UserService.java` (chuyển `list` sang service mới), `I/user/infra/UserRepository.java`, `I/user/UserErrorCodes.java`
- Test: `IT/user/UserAdminControllerTest.java`, `IT/user/UserAdminConcurrencyTest.java`

**Interfaces:**
- Produces (đều cần vai trò `admin`; gateway đã có route `/api/users/**`):

| Method, path | Body / tham số | Trả về |
|---|---|---|
| `GET /api/users` | `query` (≤ 100 ký tự; khớp một phần email, họ tên, số điện thoại; không phân biệt hoa thường), `role`, `status`, `page`, `size` | trang `AdminUserResponse`, mới tạo trước, rồi theo `id` |
| `GET /api/users/{userId}` | | `AdminUserResponse` |
| `POST /api/users/{userId}/lock` | `LockUserRequest(@NotBlank @Size(max = 500) String reason)` | `AdminUserResponse` |
| `POST /api/users/{userId}/unlock` | | `AdminUserResponse` |
| `PUT`, `DELETE /api/users/{userId}/roles/{role}` | | `AdminUserResponse` |
| `GET /api/users/{userId}/audit-log` | `page`, `size` | trang `UserAuditResponse(id, action, role, reason, actorId, actorEmail, occurredAt)`, mới nhất trước |

  - `AdminUserResponse(UUID id, String email, String fullName, String phone, List<String> roles, String status, Instant createdAt)`.
  - Bảng `user_audit_log(id uuid pk, actor_id uuid not null → users, target_user_id uuid not null → users, action varchar(20) check in ('LOCK','UNLOCK','GRANT_ROLE','REVOKE_ROLE'), role varchar(20), reason varchar(500), occurred_at timestamptz not null)`, index `(target_user_id, occurred_at desc)`.
  - Mã lỗi: `USER_NOT_FOUND` (404), `ROLE_NOT_GRANTABLE` (422, có sẵn), `CANNOT_CHANGE_OWN_ACCOUNT` (409).

- [ ] **Step 1: Viết test thất bại** trong `UserAdminControllerTest`:
  - `searchesByEmailNamePhoneRoleAndStatus`. `searchTreatsWildcardsLiterally`: có `a_b@mail.com` và `axb@mail.com`, `query=a_b` → chỉ một kết quả.
  - `lockSignsTheUserOut`: đăng nhập, khoá → đăng nhập lại `403 ACCOUNT_LOCKED`, `/api/auth/refresh` `401`; mở khoá → đăng nhập được.
  - `lockNeedsAReason`: thiếu, rỗng hoặc 501 ký tự → `422`.
  - `grantsAndRevokesInternalRoles`: `PUT roles/supporter` rồi `DELETE`; `PUT roles/provider`, `roles/abc` → `422 ROLE_NOT_GRANTABLE`.
  - `revokingTheOnlyRoleLeavesCustomer`: tài khoản chỉ có `supporter`, gỡ → `roles` = `["customer"]`.
  - `cannotChangeOwnAccount`: tự khoá, tự gỡ `admin` → `409 CANNOT_CHANGE_OWN_ACCOUNT`.
  - `demotedAdminIsRefusedWithAStillValidToken`: gỡ `ADMIN` của người gọi trong database, dùng token cũ → `403`, không đổi gì.
  - `everyChangeIsLoggedOnce`: khoá, khoá lần nữa, mở khoá, gán vai trò → 3 dòng, mới nhất trước, có `actorEmail`, `reason`.
  - `onlyAdminsMayUseTheseEndpoints`: 6 endpoint mới với token `customer`, `supporter`, `provider` → `403`; không token → `401`.
  - `unknownUserIs404`.
- [ ] **Step 2: Viết test thất bại** `UserAdminConcurrencyTest` (không `@Transactional`, tự dọn dữ liệu):
  - `twoAdminsLockingEachOtherLeaveOneActive`: hai luồng → đúng một `200`, một `403`; đúng một trong hai còn `ACTIVE`.
  - `profileUpdateDoesNotUndoALock`: transaction 1 đọc `User`; transaction 2 khoá và commit; transaction 1 `changeProfile` rồi commit → `status` vẫn `LOCKED`, họ tên là giá trị mới.
- [ ] **Step 3: Chạy** `.\mvnw.cmd -pl services/identity-service test "-Dtest=UserAdmin*Test"` → FAIL.
- [ ] **Step 4: Implement.** `User` thêm `@DynamicUpdate`, `unlock(Instant)`, `boolean revokeRole(Role, Instant)`. `UserRepository` mở rộng `JpaSpecificationExecutor<User>` và có `List<User> lockAll(Collection<UUID> ids)` (`PESSIMISTIC_WRITE`, `order by u.id`). Mọi thao tác của `UserAdminService` nhận `actorId` từ `sub` của token và là lần đọc `User` đầu tiên trong transaction, để không dùng bản cũ trong persistence context. Tìm kiếm escape `\`, `%`, `_`.
- [ ] **Step 5: Chạy** `.\mvnw.cmd -pl services/identity-service verify` → `BUILD SUCCESS`.
- [ ] **Step 6: Commit** `feat(identity): let administrators search, lock and assign roles with an audit log`

### Task 8: admin – Trang Tài khoản

**Files:**
- Create: `AD/users/types.ts`, `AD/users/api.ts`, `AD/users/userErrors.ts`, `AD/users/testData.ts`, `AD/pages/UserListPage.tsx`, `AD/pages/UserDetailPage.tsx`
- Modify: `AD/routes.tsx` (`users`, `users/:userId`), `AD/AdminLayout.tsx` (mục "Tài khoản", `IconUsers`, ngay sau "Tổng quan")
- Test: `AD/pages/UserListPage.test.tsx`, `AD/pages/UserDetailPage.test.tsx`

**Interfaces:** Consumes: Task 7; `roleLabel`, `useAuth` từ `@/shared/auth`; mẫu danh sách "Xem thêm" của `ProviderReviewListPage`.

Nội dung:
- **Danh sách:** ô tìm (gửi khi nhấn Enter hoặc nút "Tìm"), lọc vai trò, trạng thái; bảng họ tên, email, số điện thoại, vai trò, trạng thái ("Đang hoạt động", "Đã khoá").
- **Chi tiết:** thông tin; nút "Khoá tài khoản" mở `Modal` nhập lý do, ghi rõ "Người dùng bị đăng xuất; phiên đang mở có thể còn hoạt động tối đa 15 phút."; "Mở khoá"; công tắc cho `admin`, `supporter` có bước xác nhận; các vai trò khác chỉ hiện, kèm "Cấp qua duyệt hồ sơ"; nhật ký thao tác.
- **Chính mình:** các nút bị khoá, kèm "Không thể tự thay đổi tài khoản của mình.".

- [ ] **Step 1: Viết test thất bại:**
  - `UserListPage`: `tìm và lọc gửi đúng tham số`; `không có kết quả`; `menu Quản trị có mục Tài khoản`.
  - `UserDetailPage`: `khoá cần lý do rồi hiện Đã khoá` (body gửi `{reason}`); `mở khoá`; `gán vai trò hỗ trợ cần xác nhận` (`PUT …/roles/supporter`); `không cho sửa vai trò nhà cung cấp`; `tài khoản của chính mình thì khoá các nút`; `lỗi CANNOT_CHANGE_OWN_ACCOUNT và ROLE_NOT_GRANTABLE hiện tiếng Việt`; `nhật ký hiện người thao tác và lý do`.
- [ ] **Step 2: Chạy** `npx vitest run src/areas/admin/pages/User` → FAIL.
- [ ] **Step 3: Implement.** Sau mỗi thao tác, làm mới query danh sách, chi tiết và nhật ký.
- [ ] **Step 4: Chạy** `npm run verify` → pass.
- [ ] **Step 5: Commit** `feat(frontend): let administrators manage accounts`

---

## Phần D – Hồi quy trước demo (STT 20)

### Task 9: Script smoke, chạy lại toàn bộ, tài liệu

**Files:**
- Create: `base-backend/scripts/sprint1-smoke.mjs`
- Modify: `README.md` (bảng tính năng: thêm dòng lọc/so sánh và quản lý tài khoản, "**Đã có** (Sprint 1)"; §9: cách chạy script), `docs/coach-booking-design-plan/coach-booking-design.md` (§8.2: bước lọc theo D1–D5; §11.1: tham số của `/api/trips/search`; thêm §12.6 quản lý tài khoản theo A1–A8; §14: task 19–21 theo plan này)

**Interfaces:** `node scripts/sprint1-smoke.mjs`, biến tuỳ chọn `SMOKE_BASE_URL` (mặc định `http://localhost:8080`; host khác `localhost`, `127.0.0.1` → dừng ngay). In `PASS`/`FAIL` từng bước, thoát mã 1 nếu có bước lỗi. Tài khoản quản trị là tài khoản demo trong seed.

- [ ] **Step 1: Viết script** theo kịch bản demo STT 22, qua gateway:
  1. Đăng ký `smoke-<ngẫu nhiên>@demo.local`, nộp hồ sơ nhà xe với mã số thuế ngẫu nhiên; mở bán khi chưa duyệt → `403`.
  2. `admin@demo.local` từ chối kèm lý do; nhà xe nộp lại; quản trị viên duyệt; đăng nhập lại → có vai trò `provider`.
  3. Tạo hạng ghế, loại xe `LIMOUSINE`, sơ đồ từ mẫu, xe, tuyến Mỹ Đình → Niệm Nghĩa (điểm dừng demo `…b001`, `…b004`).
  4. Tạo chuyến ngày kia; tạo chuyến chồng giờ → `409 VEHICLE_SCHEDULE_CONFLICT`; mở bán.
  5. Khách ẩn danh tìm: lọc theo nhà xe mới → đúng 1 chuyến, còn đủ ghế; `category=COACH` → 0 chuyến; `sort=PRICE_ASC` không lọc → giá không giảm dần.
  6. `provider@demo.local` đọc chuyến của nhà xe mới → `404`.
  7. Chức năng tuần Base: gợi ý điểm dừng, chi tiết chuyến, `GET /api/users/me`, làm mới phiên, `GET /api/drivers/me` của `driver@demo.local`.
  8. (phần C) Khoá tài khoản smoke → đăng nhập `403 ACCOUNT_LOCKED`; nhật ký có 1 dòng; mở khoá → đăng nhập được.
  9. Đóng bán chuyến smoke, để dữ liệu thử không lẫn vào buổi demo.
- [ ] **Step 2: Chạy** trên stack local (thứ tự khởi động theo README §7) → mọi bước `PASS`, mã thoát 0. Chạy lần thứ hai → vẫn `PASS`.
- [ ] **Step 3: Kiểm tra giao diện** ở cỡ máy tính và 375 px: lọc, sắp xếp, so sánh 3 chuyến; tải lại trang giữ bộ lọc; (phần C) khoá và mở khoá một tài khoản. Bảng so sánh và bảng tài khoản cuộn ngang được, không tràn trang.
- [ ] **Step 4: Cổng chất lượng:** `.\mvnw.cmd verify` → `BUILD SUCCESS`; `npm run verify` → pass. Lỗi tìm thấy ở Step 2–4: viết test tái hiện trước, rồi sửa.
- [ ] **Step 5: Commit** `test: add a Sprint 1 smoke script` và `docs: document trip filters and account management`

---

## Đối chiếu với yêu cầu

| Yêu cầu | Task |
|---|---|
| Lọc theo nhà xe, loại xe, khung giờ, khoảng giá (19) | 1, 2 |
| Sắp xếp theo giá, giờ đi, thời lượng (19) | 1, 2 |
| Hiển thị hạng ghế và tiện ích limousine; so sánh chuyến (19) | 1, 3 |
| Test quyền theo từng nhà xe (20) | 4 |
| Test trùng lịch xe (20) | 4, 5 (cùng các test có sẵn của task 18) |
| Test luồng duyệt (20) | 4 (`staffOfUnapprovedProviderIsDenied`), 9; `ProviderReviewTest` có sẵn |
| Chạy lại chức năng tuần Base (20) | 9 |
| Sửa lỗi trước buổi demo (20) | 5, 6, 9 |
| Tìm kiếm, khoá/mở khoá, gán vai trò, nhật ký (21) | 7, 8 |

**Ngoài phạm vi:** đặt lại mật khẩu hộ người dùng; tạm ngừng cả nhà xe (`SUSPENDED`); gợi ý ngày lân cận khi không có chuyến (§2.2); gỡ vai trò `provider`, `driver` bằng tay; quay video demo (STT 22, ngày 5).
