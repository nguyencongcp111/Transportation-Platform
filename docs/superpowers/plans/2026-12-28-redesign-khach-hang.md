# Thiết kế lại màn đăng nhập và khách hàng đặt vé – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đưa mockup v2 đã duyệt vào các màn Đăng nhập, Đăng ký, Tìm chuyến, Kết quả, Chọn ghế, Tài khoản và trang lỗi, hết các lỗi V1–V8, không đổi nghiệp vụ và API.

**Architecture:** Chỉ có frontend. Màu mới là biến `--tp-*` trong theme; một thuộc tính `data-area="customer"` trên `<html>` bật chúng cho khu khách hàng, nên khu Nhà xe, Tài xế, Quản trị không đổi. Phần xử lý giữ chỗ trong `TripSeatSection` được tách nguyên trạng thành hook `useSeatBooking`, để sơ đồ, vé và thanh đáy cùng dùng. Việc nào cũng để lại một màn chạy được.

**Tech Stack:** React 19, TypeScript 6, Mantine 9, TanStack Query 5, React Router 8, CSS modules, Vitest + Testing Library. Không thêm thư viện.

**Spec:** `docs/superpowers/specs/2026-12-28-redesign-khach-hang-design.md`. Mockup: Figma "FE Transportation Platform", trang "Khách hàng & Đăng nhập · Phase 1 · v1", các khối "v2 · …". Mã khung (01, 04b, M06…) dưới đây là tên khung trong đó.

## Global Constraints

- Không đổi nghiệp vụ, API, đường dẫn trang. Chỉ thêm tham số `passengers` vào link `/trips/:id`.
- Không sửa giao diện khu Nhà xe, Tài xế, Quản trị, Hỗ trợ. Component trong `src/shared/ui` chỉ được thêm prop tuỳ chọn, giá trị mặc định giữ nguyên như cũ.
- Đỏ `#B3141F` chỉ dùng cho nút chính, ghế đang chọn, đường nối tuyến, giá tổng (và mục điều hướng đang mở, tên nền tảng như mockup).
- Cỡ chữ 30 / 22 / 18 / 16 / 14. Dưới 14 chỉ có nhãn 13px ở thanh điều hướng điện thoại. Giờ, giá, đồng hồ: `font-variant-numeric: tabular-nums`.
- Khoảng cách là bội số của 4. Bo góc: ô nhập và nút 10, thẻ 14, viên lọc bo tròn hẳn. Vùng bấm cao ≥ 44px. Nội dung rộng tối đa 1200px, lề điện thoại 16px.
- Tương phản: chữ ≥ 4,5:1; viền ô nhập và viền ghế ≥ 3:1. Không ghi mã màu trong file CSS hay TSX của khu khách hàng.
- Mỗi trang đúng một `h1`, cấp dưới không nhảy bậc, có tiêu đề tab riêng dạng `{Tên} · Transportation Platform`.
- Ngưỡng màn hình: điện thoại `< 48em`; form tìm xếp dọc `< 64em`; sơ đồ và vé hai cột từ `62em`.
- Chữ hiển thị tiếng Việt. Chuỗi trong kế hoạch này dùng nguyên văn.
- Làm trên nhánh `feature/redesign-khach-hang` tách từ `develop`. Commit chỉ lấy file của task: `git add <paths> && git commit -m "…" -- <paths>`. Không động vào file người dùng đã stage sẵn, `.idea/`, `docs/assets/`.
- Mọi lệnh chạy từ `base-frontend`. Cuối mỗi task chạy `npm run verify`, phải qua hết.
- Vite 5173 và backend 8080–8083 đang do người dùng chạy: dùng để xem, không dừng.

## Quyết định bổ sung (designer call)

| # | Quyết định |
|---|---|
| D1 | **"Ngừng bán" áp cho cả chuyến.** Mockup vẽ ghế A18 ngừng bán riêng, nhưng API chỉ trả ghế trống, đang giữ, đã bán. Kiểu "Ngừng bán" dùng cho mọi ghế trống khi `onSale = false`; ô chú thích của nó cũng chỉ hiện lúc đó |
| D2 | **Hết phiên khi đang giữ (07f).** Mockup vẫn vẽ ghế và đồng hồ, nhưng khi mất phiên trang không còn biết ghế nào của khách. Giữ cách làm cũ (bỏ chọn, mời đăng nhập lại); vé ghi trạng thái "Hết phiên" và "Đăng nhập lại để xem ghế bạn đang giữ." |
| D3 | **Chuyến ngừng bán, khách không giữ ghế nào:** vé ghi "Ngừng bán", "Chuyến đã ngừng bán vé." |
| D4 | **Bộ lọc áp dụng ngay** như hiện nay, kể cả trong ngăn kéo điện thoại; "Xem 2 chuyến" chỉ đóng ngăn kéo. Chọn sắp xếp, loại xe, giờ đi thì viên tự đóng; Giá và Nhà xe thì ở lại |
| D5 | **Kết quả cuộn theo cả trang**, không còn khung cuộn riêng. Vì vậy cần `<ScrollRestoration />`: sang trang mới hoặc đổi bộ lọc thì về đầu, bấm Back thì về chỗ cũ |
| D6 | **Form Sửa tại chỗ** có thêm nút "Đóng" (mockup chưa vẽ lối thoát). Esc cũng đóng. Đóng thì focus về nút Sửa |
| D7 | **Tên hạng ghế** lấy nguyên từ API ("Giường nằm tầng dưới"), không rút gọn như chữ mẫu. Nhãn nhà xe trong bộ lọc giữ dạng "Tên (số chuyến)" |
| D8 | **Thẻ chuyến trên điện thoại** ẩn giá từng hạng đúng như M04; khách vẫn thấy ở bảng so sánh và tab tầng |
| D9 | **Số khách ngoài 1–5 trong URL:** form lấy về khoảng 1–5; trang chọn ghế coi như không có |

## Kiểm thử cũ phải sửa

Spec yêu cầu giữ kiểm thử hiện có chạy qua. Các bài dưới đây tìm phần tử bằng đúng câu chữ hoặc loại ô mà mockup đã thay. Chỉ sửa cách tìm và cách bấm; **điều được kiểm tra giữ nguyên**. Bài khác mà hỏng thì sửa code, không sửa test.

| File | Cũ → mới | Task |
|---|---|---|
| `LoginPage`, `RegisterPage`, `routes` | tiêu đề "Tìm chuyến xe" → "Bạn muốn đi đâu?" | 3 |
| `SearchForm` | ô ngày gõ tay → mở lịch rồi bấm ngày | 3 |
| `SearchResultsPage` | link Đặt vé có thêm `&passengers=2`; nút ngày tìm bằng `/^Đổi ngày xuất phát/`; "Ngày 20/12/2026 · 2 khách" → nút ngày có "Chủ Nhật, 20/12/2026" | 4 |
| `SearchResultsPage` | `selectOptions` và `toHaveValue` → bấm viên rồi bấm lựa chọn, đọc giá trị từ tên viên | 5 |
| `SearchResultsPage` | "Giá từ 180.000" → "từ 180.000"; "Ghế limousine: 320.000" → "Ghế limousine 320.000"; "Tiện ích: Sạc USB…" → "Sạc USB…"; bỏ `tabindex="0"` và `scrollTop` của khung cuộn riêng, thay bằng bài cuộn trang (D5) | 6 |
| `TripSeatSection` | tab "1 đã chọn" → "1 ghế" | 8 |
| `SeatHoldFlow` | "Đang giữ chỗ · còn 10:00" → "Đang giữ ghế, còn 10:00"; link "← Kết quả tìm chuyến" → "Kết quả tìm chuyến" | 9 |
| `TripDetailPage` | `h1` "A → B" → "A đến B"; vùng "Thông tin chuyến" → "Vé của bạn"; hạng ghế và giá tìm ở tab tầng | 9 |

## Review Focus

1. Link có `passengers` sai (`0`, `9`, `abc`): form không lỗi, thanh đáy không ghi "2/9 ghế" (Task 3, Task 9).
2. Cuộn sâu trong kết quả, mở một chuyến rồi bấm Back: trang chuyến mở từ đầu, danh sách về đúng chỗ (Task 6).
3. Gợi ý điểm bị lỗi mạng, hoặc vừa gõ xong chưa kịp gọi: không được báo "Không có điểm phù hợp" (Task 3).
4. Trình duyệt chặn bộ nhớ, hoặc vào đăng nhập từ link chuyến mà chưa chọn ghế: ghi "Đăng nhập để tiếp tục.", không có "ghế " trống (Task 2).
5. Đang giữ ghế mà chỉ bỏ bớt, chỉ thêm, hoặc bỏ chọn hết: câu trên vé phải đúng từng trường hợp (Task 9).

---

### Task 1: Nền chung

**Files:**
- Create: `src/shared/theme/customerColors.ts`, `customerArea.css`, `useCustomerArea.ts`
- Create: `src/shared/lib/usePageTitle.ts`, `src/shared/lib/usePhone.ts`
- Create: `src/shared/ui/PatternStrip.tsx` (+ `.module.css`)
- Create: `src/areas/customer/route/RouteLine.tsx` (+ `.module.css`), `src/areas/customer/route/stopName.ts`
- Create: `src/test/viewport.ts`
- Modify: `src/shared/theme/theme.ts`, `src/shared/ui/index.ts`, `src/areas/customer/CustomerLayout.tsx` (+ `.module.css`), `src/test/setup.ts`
- Delete: `src/areas/customer/assets/triangle-pattern-wide.png`
- Test: `src/shared/theme/customerColors.test.ts`, `src/areas/customer/route/RouteLine.test.tsx`, `stopName.test.ts`, `src/areas/customer/CustomerLayout.test.tsx`

**Interfaces (Produces):**
- `customerColors`: `text #241416`, `muted #5E4A4D`, `placeholder #75666A`, `line #E3D3D5`, `control #8F7A7D`, `brand #B3141F`, `brandDark #8B0F1A`, `brandPale #FBE9EA`, `error #C2200F`, `held #ECE8E8`, `heldText #544B4C`, `sold #544B4C`, `closedText #75666A`, `white #FFFFFF`. `cssVariablesResolver` phát ra thành `--tp-c-{tên-gạch-nối}`.
- `customerArea.css`: dưới `:root[data-area='customer']`, nối biến Mantine (viền ô nhập → `control`, lỗi → `error`, gợi ý → `placeholder`) và đặt nhãn 14px, ô nhập và nút cao 44px. `theme.ts` đổi `fontSize: 13` của nhãn thành `var(--tp-label-size, 13px)`.
- `useCustomerArea(): void` đặt `document.documentElement.dataset.area = 'customer'`, gỡ khi rời đi. Đặt trên `<html>` để hộp thoại, ngăn kéo và danh sách gợi ý (vẽ ngoài cây trang) cũng ăn màu.
- `usePageTitle(title: string): void` đặt `document.title`, trả về `Transportation Platform` khi gỡ.
- `usePhone(): boolean` = `useMediaQuery('(max-width: 47.9375em)', false, { getInitialValueInEffect: false })`.
- `src/test/viewport.ts`: `asPhone(): void` cho `matchMedia` trả `matches: true` với đúng truy vấn trên. `setup.ts` khôi phục stub cũ trước mỗi bài và thêm `window.scrollTo = () => {}`.
- `RouteLine({ className? })` chỉ là hình, `aria-hidden`. `RouteName({ from, to, short? }: { from: string; to: string; short?: boolean })` vẽ `from` – đường nối – `to`, chữ đọc được là "A đến B".
- `shortStopName(name: string): string`.
- `PatternStrip()` dùng `triangle-pattern.svg` làm mask, màu `brand`, nhạt dần lên trên, `aria-hidden`.
- `CustomerLayout`: nền trắng; đầu trang và nội dung rộng 1200px; `<ScrollRestoration />`; `data-bleed` cho trang chủ. Điện thoại: ẩn đầu trang ở `/search` và `/trips/:id`; ở `/trips/:id` ẩn cả thanh điều hướng dưới. Trên thẻ gốc của layout: `data-phone-header="hidden"`, `data-phone-nav="hidden"`.

- [ ] **Step 1: Write the failing tests**

```ts
// customerColors.test.ts — hàm contrast(a, b) theo WCAG viết ngay trong file test
it.each([
  ['text', 'white', 4.5], ['muted', 'white', 4.5], ['placeholder', 'white', 4.5], ['error', 'white', 4.5],
  ['white', 'brand', 4.5], ['brandDark', 'brandPale', 4.5], ['heldText', 'held', 4.5], ['white', 'sold', 4.5],
  ['closedText', 'white', 4.5], ['control', 'white', 3], ['control', 'held', 3], ['brand', 'white', 3],
])('%s trên %s đạt %d:1')
// stopName.test.ts
'Bến xe Cầu Rào' → 'Cầu Rào';  'Văn phòng 12 Lạch Tray' → giữ nguyên;  'Bến xe' → 'Bến xe'
```

```tsx
// RouteLine.test.tsx
it('tên tuyến đọc được là "A đến B"')      // <h1><RouteName from="Bến xe A" to="Bến xe B" /></h1> → heading name 'Bến xe A đến Bến xe B'
// CustomerLayout.test.tsx (renderRoute)
it('vào khu khách hàng thì bật màu riêng, rời đi thì tắt') // '/' → documentElement data-area="customer"; signedInAs provider, router.navigate('/provider') → không còn thuộc tính
it('điện thoại: màn chọn ghế không có đầu trang và thanh dưới') // đánh dấu data-phone-header, data-phone-nav = "hidden" ở /trips/…; '/search' chỉ có data-phone-header
```

- [ ] **Step 2:** Run `npx vitest run src/shared/theme src/areas/customer/route src/areas/customer/CustomerLayout.test.tsx`. Expected: FAIL, chưa có module.
- [ ] **Step 3: Implement** theo Interfaces.
- [ ] **Step 4:** Chạy lại lệnh ở Step 2. Expected: PASS. Rồi `npm run verify`. Expected: PASS, không sửa test cũ nào.
- [ ] **Step 5: Xem bằng mắt** `/provider` và `/admin` trước và sau: hai ảnh chụp giống nhau.
- [ ] **Step 6: Commit** `feat(frontend): add the customer area's colours, page frame and route line`

---

### Task 2: Đăng nhập và Đăng ký (khung 01–02b, M01, M02)

**Files:**
- Create: `src/shared/assets/road/road-tall-480.webp`, `road-tall-960.webp`, `road-wide-768.webp`, `road-wide-1152.webp`
- Create: `src/shared/ui/RoadPicture.tsx`
- Modify: `src/app/pages/AuthLayout.tsx` (+ `.module.css`), `LoginPage.tsx`, `RegisterPage.tsx`, `src/areas/customer/booking/pendingSelection.ts`, `TripSeatSection.tsx` (chỉ `signIn`)
- Delete: `src/app/assets/login.jpg`
- Test: `LoginPage.test.tsx`, `RegisterPage.test.tsx`, `pendingSelection.test.ts`, `SeatHoldFlow.test.tsx`

**Interfaces:**
- Consumes: `useCustomerArea`, `usePageTitle`, `usePhone` (Task 1).
- Produces:
  - `savePendingSelection(tripId: string, tripSeatIds: readonly string[], seatCodes: readonly string[] = []): void`
  - `readPendingSeatCodes(tripId: string): string[]`; khoá riêng `pending-seat-codes:${tripId}`, nên định dạng cũ không đổi. `clearPendingSelection` xoá cả hai.
  - `RoadPicture({ crop, sizes, className }: { crop: 'tall' | 'wide'; sizes: string; className?: string })`, `alt=""`, dùng `srcSet`.
  - `AuthLayout({ title, intro?, phonePicture = true, children })` giữ `h1`, tên nền tảng, link "Về tìm chuyến" (`/`) và `<ScrollRestoration />`, để trang đăng nhập không mở ở giữa khi khách đang cuộn sâu. Đăng ký truyền `phonePicture={false}`: ảnh không được render, nên máy không tải.
- **Cắt ảnh** từ `docs/assets/frontend/login_screen (2).png` (1152×928, ngôi sao mờ quanh điểm 997, 772): `tall` lấy x 0–960, y 0–928; `wide` lấy x 0–1152, y 0–735. Sinh bằng canvas trong Chrome headless (script để ở scratchpad, không commit), WebP chất lượng 0,82.

- [ ] **Step 1: Write the failing tests**

```tsx
// LoginPage.test.tsx
it('bỏ trống thì báo tại ô, không gọi máy chủ')          // bấm Đăng nhập → 'Vui lòng nhập email.', 'Vui lòng nhập mật khẩu.'; callsTo '/auth/login' = 0; ô email có focus
it('tới từ màn chọn ghế thì nói rõ giữ ghế nào')          // savePendingSelection('t1', ['a','b'], ['A05','A06']); /login?redirectTo=%2Ftrips%2Ft1%3Forigin%3Dx → 'Đăng nhập để giữ ghế A05, A06.'
it.each(['/login', '/login?redirectTo=%2Faccount', '/login?redirectTo=%2Ftrips%2Ft9'])('%s: không có ghế thì ghi câu chung') // 'Đăng nhập để tiếp tục.'
it('trình duyệt chặn bộ nhớ vẫn mở được trang')           // Storage.prototype.getItem ném lỗi → 'Đăng nhập để tiếp tục.'
it('có đường về tìm chuyến')                              // link 'Về tìm chuyến' → '/'
it('tab trình duyệt ghi tên trang')                       // document.title 'Đăng nhập · Transportation Platform'
// RegisterPage.test.tsx
it('điện thoại không tải ảnh')                            // asPhone(); /register → document.querySelector('img') null; /login → có
// pendingSelection.test.ts
it('nhớ mã ghế cùng lựa chọn, xoá thì mất cả hai')
// SeatHoldFlow.test.tsx, thêm vào bài 'bấm Tiếp tục thì sang trang đăng nhập…'
expect(await screen.findByText('Đăng nhập để giữ ghế A03, A01.')).toBeInTheDocument()
```

- [ ] **Step 2:** Run `npx vitest run src/app/pages src/areas/customer/booking`. Expected: FAIL ở các bài mới.
- [ ] **Step 3: Sinh 4 ảnh.** Kiểm tra: mở cả 4, không còn ngôi sao; tổng dung lượng dưới 250 KB.
- [ ] **Step 4: Implement.** Trống thì dùng `emailError` sẵn có và "Vui lòng nhập mật khẩu."; chỉ kiểm tra trống, không kiểm tra định dạng, để câu trả lời của máy chủ giữ nguyên. Nhãn mật khẩu của Đăng ký: "Mật khẩu (ít nhất 8 ký tự)", bỏ dòng mô tả riêng.
- [ ] **Step 5:** Chạy lại Step 2, rồi `npm run verify`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(frontend): redesign sign-in and registration`

---

### Task 3: Tìm chuyến (khung 03–03d, 09, M03)

**Files:**
- Create: `src/shared/lib/travelDate.ts`, `src/areas/customer/trips/TravelDateField.tsx`, `PassengerStepper.tsx` (+ `.module.css`), `SearchForm.module.css`
- Modify: `SearchForm.tsx`, `StopAutocomplete.tsx`, `lastSearch.ts`, `searchParams.ts`, `src/areas/customer/pages/CustomerHomePage.tsx` (+ `.module.css`), `src/shared/ui/AccountMenu.tsx` (prop tuỳ chọn `guestHint?: string`), `CustomerLayout.tsx` (truyền `guestHint="Đăng nhập để giữ ghế và xem hồ sơ."`)
- Test: `SearchForm.test.tsx`, `searchParams.test.ts`, `src/shared/lib/travelDate.test.ts`, `src/areas/customer/trips/PassengerStepper.test.tsx`

**Interfaces:**
- Consumes: `RouteLine`, `PatternStrip`, `RoadPicture`, `usePageTitle`; `RollingPopup`, `MonthCalendar`.
- Produces:
  - `travelDateLabel(date: string): { long: string; short: string; numeric: string } | null`: `'2026-12-30'` → `'Thứ Tư, 30/12/2026'`, `'T4, 30/12'`, `'30/12/2026'`; không phải ngày thật → `null`. Tên thứ dùng bảng tự ghi, không dùng `Intl`.
  - `TravelDateField({ label, value, onChange, error })`: nút có tên "Ngày đi 30/12/2026" mở lịch.
  - `PassengerStepper({ value, onChange }: { value: number; onChange: (n: number) => void })`: nhóm "Số khách", nút "Bớt khách", "Thêm khách", khoá ở 1 và 5.
  - `MAX_PASSENGERS = 5` và `passengersFrom(params: URLSearchParams): number | null` (số nguyên 1–5, còn lại `null`) trong `searchParams.ts`. `initialFromParams` kẹp số nguyên dương lớn hơn 5 về 5.
  - `lastSearchParams(): URLSearchParams | null` trong `lastSearch.ts`.
  - `SearchForm({ initial, onSubmitted }: { initial?: SearchFormInitial; onSubmitted?: () => void })`.
- Trang chủ: tham số trong URL có `origin` thì dùng URL, không có thì dùng `lastSearchParams()`.
- Câu trong ô điểm, xét theo thứ tự: chưa đủ 2 ký tự và không có `originStopId` → "Gõ ít nhất 2 ký tự để tìm điểm."; chữ đang gõ khác chữ đã gửi, hoặc đang tải → "Đang tìm…"; lỗi → "Chưa tải được gợi ý, vui lòng gõ lại."; còn lại → "Không có điểm phù hợp".

- [ ] **Step 1: Write the failing tests**

```tsx
// SearchForm.test.tsx
it('chưa gõ đủ 2 ký tự thì hướng dẫn, không báo không có điểm') // mở ô Điểm đi → 'Gõ ít nhất 2 ký tự để tìm điểm.'; gõ 'm' → vẫn câu đó; không có 'Không có điểm phù hợp'
it('gõ xong mà chưa có trả lời thì báo đang tìm')               // gợi ý trả Promise treo; gõ 'my' → ngay lập tức 'Đang tìm…', không lúc nào có 'Không có điểm phù hợp'
it('gợi ý lỗi thì nói là lỗi')                                  // problem(503) → 'Chưa tải được gợi ý, vui lòng gõ lại.'
it('đã chọn điểm đi thì mở điểm đến thấy ngay gợi ý')           // không cần gõ
it('quay về trang chủ thì điền lại lần tìm vừa rồi')            // rememberSearch('?origin=…&passengers=3'); '/' → hai ô có tên điểm, số khách 3
it('URL có điều kiện thì ưu tiên URL hơn lần tìm cũ')
it.each([['9', '5'], ['0', '1'], ['abc', '1']])('số khách %s trong link thành %s')
it('không chọn được ngày đã qua')                               // Date giả 2026-12-16T03:00Z → ngày 15 disabled
// PassengerStepper.test.tsx
it('không xuống dưới 1, không lên quá 5')
```

- [ ] **Step 2:** Run `npx vitest run src/areas/customer/trips src/shared/lib`. Expected: FAIL.
- [ ] **Step 3: Implement.** Từ 64em: một hàng gồm Điểm đi – đường nối – Điểm đến, Ngày đi, Số khách, nút; lỗi nằm dưới ô, không đẩy lệch các ô khác. Dưới 64em xếp dọc; điện thoại để Ngày đi và Số khách chung một hàng. Trang chủ: `h1` "Bạn muốn đi đâu?", ảnh `wide` cao 450px, thẻ đè lên mép dưới 60px, dải hoạ tiết ở đáy.
- [ ] **Step 4:** Sửa test cũ theo bảng. Chạy lại Step 2, rồi `npm run verify`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(frontend): redesign the trip search page`

---

### Task 4: Thanh tuyến ở Kết quả (khung 04, 04d, 04e)

**Files:**
- Create: `src/areas/customer/trips/RouteBar.tsx` (+ `.module.css`)
- Modify: `DepartureDatePicker.tsx` (+ `.module.css`), `tripLinks.ts`, `TripCard.tsx`, `TripComparison.tsx`, `src/areas/customer/pages/SearchResultsPage.tsx`
- Test: `SearchResultsPage.test.tsx`

**Interfaces:**
- Consumes: `RouteName`, `travelDateLabel`, `passengersFrom`, `SearchForm.onSubmitted`, `usePhone`, `usePageTitle`.
- Produces:
  - `RouteBar({ params, onDateChange, focusDate }: { params: URLSearchParams; onDateChange: (date: string) => void; focusDate: boolean })`, chứa `h1`.
  - `tripDetailUrl(trip: TripSearchItem, passengers: number | null): string` thêm `passengers` khi khác `null`. `TripCard` và `TripComparison` nhận thêm prop `passengers: number | null`.
  - `DepartureDatePicker` hiện `long` (điện thoại: `short`), tên đọc "Đổi ngày xuất phát, Thứ Tư, 30/12/2026"; ngày sai thì hiện "Chọn ngày".

- [ ] **Step 1: Write the failing tests**

```tsx
it('bấm Sửa thì mở form điền sẵn ngay tại chỗ')     // bấm 'Sửa' → combobox 'Điểm đi' = STOP_A.name, focus ở đó; vẫn ở /search; danh sách chuyến vẫn còn
it('đóng form bằng Đóng hoặc Esc, focus về Sửa')     // không đổi URL
it('tìm lại y như cũ thì form cũng đóng')            // bấm Tìm chuyến không đổi gì → nút 'Sửa' hiện lại
it('đổi số khách trong form thì tìm lại')            // Thêm khách → Tìm chuyến → URL passengers=3
it('lỗi tải thì thanh tuyến vẫn dùng được')          // problem(422) → nút Đổi ngày và Sửa còn bấm được
it('tab trình duyệt ghi tên tuyến')                  // 'Bến xe Mỹ Đình đến Bến xe Niệm Nghĩa · Transportation Platform'
```

- [ ] **Step 2:** Run `npx vitest run src/areas/customer/pages/SearchResultsPage.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** Điện thoại: thanh tuyến dính trên cùng, hai dòng như M04.
- [ ] **Step 4:** Sửa test cũ theo bảng. `npm run verify`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(frontend): show and edit the search on the results page`

---

### Task 5: Viên lọc và ngăn kéo (khung 04b, 04c, 04g, M04b)

**Files:**
- Create: `src/areas/customer/trips/filters/FilterBar.tsx` (+ `.module.css`), `FilterPill.tsx`, `FilterSheet.tsx`, `OptionList.tsx`, `ProviderOptions.tsx`, `PriceRange.tsx` (chuyển nguyên logic từ `TripFilterPanel.tsx`), `filterLabels.ts`
- Delete: `src/areas/customer/trips/TripFilterPanel.tsx`, `TripFilterPanel.module.css`
- Modify: `SearchResultsPage.tsx`, `tripFilters.ts` (thêm `short` cho từng khung giờ: "Rạng sáng", "Buổi sáng", "Buổi chiều", "Buổi tối")
- Test: `filters/filterLabels.test.ts`, `filters/FilterBar.test.tsx`, `SearchResultsPage.test.tsx`

**Interfaces:**
- Consumes: `RollingPopup`, `usePhone`, `TripFilterValues`, `filterCount`.
- Produces:
  - `FilterBar({ values, facets, total, loading, onChange, onClear }: { values: TripFilterValues; facets?: TripFacets; total?: number; loading: boolean; onChange: (c: Partial<TripFilterValues>) => void; onClear: () => void })`: vùng "Sắp xếp và lọc", ghi "{total} chuyến" với `aria-live="polite"`.
  - `OptionList<K extends string>({ label, options, value, onSelect }: { label: string; options: { value: K | null; label: string }[]; value: K | null; onSelect: (v: K | null) => void })`: nhóm các nút `aria-pressed`. Không dùng radio, vì phím mũi tên sẽ gọi API ở mỗi bước.
  - `priceLabel(min: number | null, max: number | null): string`.
- Tên đọc của viên: "Sắp xếp: Giờ đi sớm nhất", "Loại xe" hoặc "Loại xe: Limousine", "Giờ đi: Buổi sáng", "Giá: Đến 300.000 ₫", "Nhà xe (1)". Mặt chữ của viên đang lọc chỉ ghi giá trị như mockup.
- Không có chuyến nào trong ngày (`facets.totalTrips === 0`) hoặc lỗi tải: ẩn hàng viên lọc (04h, 04i).

- [ ] **Step 1: Write the failing tests**

```ts
// filterLabels.test.ts (so sánh sau khi đổi khoảng trắng cứng thành thường)
priceLabel(null, null) → 'Giá';  (200000, null) → 'Từ 200.000 ₫';  (null, 300000) → 'Đến 300.000 ₫';  (200000, 300000) → '200.000 – 300.000 ₫'
```

```tsx
// FilterBar.test.tsx
it('chọn loại xe thì viên đóng và ghi giá trị')         // aria-expanded false; tên 'Loại xe: Limousine'
it('tick nhà xe thì viên vẫn mở')
it('Enter trong ô giá áp dụng và đóng viên')
it('giá sai thì viên ở lại với câu lỗi')                 // 'Giá từ không được lớn hơn giá đến.'
it('có lọc mới hiện Xoá bộ lọc; sắp xếp không tính')
it('điện thoại: hai viên, ngăn kéo ghi số chuyến')       // asPhone(); 'Bộ lọc (2)' → dialog 'Bộ lọc' có Loại xe, Giờ đi, Giá từ, Giá đến, Nhà xe; nút 'Xem 2 chuyến' đóng, focus về viên
it('điện thoại: đang tải thì nút Xem quay, không ghi số cũ')
```

- [ ] **Step 2:** Run `npx vitest run src/areas/customer/trips/filters`. Expected: FAIL.
- [ ] **Step 3: Implement.** Điện thoại dùng `Drawer` của Mantine, `position="bottom"`, cao tối đa 85dvh, nút dưới cùng luôn thấy.
- [ ] **Step 4:** Sửa test cũ theo bảng. `npm run verify`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(frontend): filter trips with pills and a bottom sheet`

---

### Task 6: Thẻ chuyến, khung xám, trạng thái trống và lỗi (khung 04, 04f–04i, M04)

**Files:**
- Create: `src/areas/customer/trips/TripCardSkeleton.tsx`
- Modify: `TripCard.tsx` (+ `.module.css`), `SearchResultsPage.tsx` (+ `.module.css`), `src/shared/lib/format.ts`, `src/shared/ui/EmptyState.tsx`, `ErrorFallback.tsx`
- Test: `SearchResultsPage.test.tsx`, `src/shared/lib/format.test.ts`, `src/shared/ui/ui.test.tsx`

**Interfaces:**
- Produces:
  - `formatShortDuration(minutes: number): string`: 170 → "2g50", 120 → "2g", 45 → "45p".
  - `EmptyState` và `ErrorFallback` có thêm prop `titleOrder?: 1 | 2 | 3`. Không truyền thì y như cũ.
- Trong Kết quả, tiêu đề trống và lỗi là `h2`. Lỗi: "Chưa tải được danh sách chuyến" + `getErrorMessage(query.error)` + "Thử lại".

- [ ] **Step 1: Write the failing tests**

```tsx
it('nút Đặt vé là nút chính')                                // data-variant="filled"
it('đang tải thì hiện 3 khung xám')                          // 'Đang tìm chuyến' chứa 3 phần tử data-testid="trip-skeleton"
it('mỗi trang một h1, trạng thái trống là h2')
it('đổi bộ lọc thì trang về đầu')                            // spy window.scrollTo → gọi (0, 0) sau khi đổi sắp xếp
it('mở chuyến rồi Back thì về đúng chỗ đang xem')            // window.scrollY = 900; mở chuyến → scrollTo(0, 0); navigate(-1) → scrollTo(0, 900)
it('điện thoại ghi thời lượng ngắn, vẫn đọc đủ')             // '2g30' aria-hidden, có chữ ẩn '2 giờ 30 phút'
```

- [ ] **Step 2:** Run `npx vitest run src/areas/customer/pages/SearchResultsPage.test.tsx src/shared`. Expected: FAIL.
- [ ] **Step 3: Implement.** Thẻ từ 48em chia ba phần như khung 04: giờ và đường nối; nhà xe, loại xe, tiện ích, So sánh; giá, hạng ghế, số ghế, nút. "Đặt vé" cao 44px. Ô "So sánh" có vùng bấm 44px. Bỏ khung kính mờ và danh sách cuộn riêng (D5).
- [ ] **Step 4:** Sửa test cũ theo bảng. `npm run verify`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(frontend): redesign trip cards and result states`

---

### Task 7: So sánh chuyến (khung 05, 05b, M04c, M05)

**Files:**
- Modify: `src/areas/customer/trips/TripComparison.tsx` (+ `.module.css`)
- Test: `src/areas/customer/trips/TripComparison.test.tsx` (mới), `SearchResultsPage.test.tsx` (không đổi)

**Interfaces:** Props như Task 4. Vẫn là một `table`: máy tính mỗi hàng có nhãn ở cột đầu; điện thoại mỗi hàng dữ liệu có một hàng nhãn `th colSpan` phía trên. Thứ tự hàng: Giờ đi, giờ đến ("05:30 – 08:20"); Thời gian đi; Giá từ; Loại xe; Hạng ghế; Tiện ích; Ghế trống; Đặt vé.

- [ ] **Step 1: Write the failing tests**

```tsx
it('thanh so sánh ghi tên và giờ các chuyến')               // 'Đã chọn 2 chuyến', 'Nhà xe Demo Bắc Nam 08:00, Limousine Hà Thành 09:00'
it('điện thoại: hộp thoại toàn màn hình, nhãn nằm trên từng hàng') // asPhone(); hàng ngay sau hàng nhãn 'Giá từ' có 2 ô giá
it('điện thoại: vẫn bỏ được từng chuyến và đặt vé')
```

- [ ] **Step 2:** Run `npx vitest run src/areas/customer/trips/TripComparison.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** Điện thoại: mỗi cột rộng 50% vùng nhìn, vuốt ngang có `scroll-snap`, nhãn đứng yên khi vuốt. Thanh so sánh nằm trên thanh điều hướng dưới. Nút trong thanh cao 44px.
- [ ] **Step 4:** `npm run verify`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(frontend): compare trips side by side on phones`

---

### Task 8: Sơ đồ ghế (khung 06, 06d, "Ghế có giá")

**Files:**
- Create: `src/areas/customer/booking/seatSize.ts`, `SeatLegend.tsx`, `SeatButton.tsx`
- Modify: `CustomerSeatMap.tsx` (+ `.module.css`), `TripSeatSection.tsx` (truyền `locked`), `src/shared/ui/seatGrid/SeatDeckGrid.tsx` (thêm `gap?: { column: number; row: number }`, mặc định 8 và 8)
- Test: `seatSize.test.ts`, `TripSeatSection.test.tsx`, `SeatDeckGrid.test.tsx`, `SeatHoldFlow.test.tsx`

**Interfaces:**
- Produces:
  - `seatSize(columns: number, phone: boolean): { width: number; column: number; row: number }`: điện thoại ≤ 3 cột → 100/12/8, 4 cột → 72/12/8, từ 5 cột → 64/8/8 (cuộn ngang); màn rộng ≤ 5 cột → 112/28/10, hơn → 92/12/10. Ghế cao 44px trên điện thoại, 48px trên màn rộng.
  - `SeatButton({ seat, picked, closed, locked, showPrice, width, onClick })`: `data-state` là `free | picked | held | sold | closed`, kiểu theo bảng trạng thái trong spec. Tên đọc giữ nguyên như hiện nay.
  - `CustomerSeatMap` có thêm prop `locked: boolean`: đang gửi yêu cầu giữ thì không bấm được ghế, hình không đổi.
- Tab: "Tầng 1", rồi "{hạng} · {giá}" nếu tầng chỉ có một hạng, rồi "2 ghế" nếu đã chọn. Điện thoại bỏ tên hạng. Xe một tầng: không có tab, dòng "{hạng} · {giá}" nằm trên chú thích. Thông báo nằm trên các tab.

- [ ] **Step 1: Write the failing tests**

```tsx
it('mỗi trạng thái có dấu hiệu ngoài màu')             // A02 held có icon data-icon="clock"; A03 sold "x"; bấm A01 → "check"; A04 free không icon
it('tầng một hạng ghi hạng và giá trên tab')            // tab Tầng 1 có 'Giường nằm tầng dưới · 250.000'; ghế không ghi giá
it('tầng nhiều hạng ghi giá dưới mã ghế')               // deck 1 có 2 giá → nút A01 chứa '250.000', tab không ghi giá
it('chuyến ngừng bán mới có chú thích Ngừng bán')       // onSale true → không có; false → có, ghế trống data-state="closed"
it('đang gửi yêu cầu giữ thì khoá ghế')                 // SeatHoldFlow: onHold treo → seatButton('A02') disabled; trả lời xong → bấm được
// seatSize.test.ts: 3, 4, 5 cột điện thoại; 5, 6 cột màn rộng; 3×100 + 2×12 ≤ 328
```

- [ ] **Step 2:** Run `npx vitest run src/areas/customer/booking src/shared/ui/seatGrid`. Expected: FAIL.
- [ ] **Step 3: Implement.** Không dùng `seatClassColors` ở đây nữa; khu Nhà xe vẫn dùng.
- [ ] **Step 4:** Sửa test cũ theo bảng. `npm run verify`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(frontend): tell seat states apart without colour`

---

### Task 9: Vé của bạn, thanh đáy, trang Chọn ghế (khung 06–08e, M06–M07c)

**Files:**
- Create: `src/areas/customer/booking/useSeatBooking.ts`, `ticketState.ts`, `TicketCard.tsx` (+ `.module.css`), `BookingHeader.tsx` (+ `.module.css`), `SeatPageSkeleton.tsx`
- Modify: `TripSeatSection.tsx`, `SeatSelectionBar.tsx` (+ `.module.css`), `BookingSteps.tsx` (+ `.module.css`), `ReleaseSeatsPopup.module.css`, `src/areas/customer/pages/TripDetailPage.tsx` (+ `.module.css`)
- Test: `ticketState.test.ts`, `SeatSelectionBar.test.tsx`, `TripDetailPage.test.tsx`, `SeatHoldFlow.test.tsx`

**Interfaces:**
- Consumes: `RouteLine`, `RouteName`, `shortStopName`, `passengersFrom`, `travelDateLabel`, `CustomerSeatMap.locked`.
- Produces:
  - `useSeatBooking(tripId: string): SeatBooking`, hợp có nhãn: `{ status: 'loading' } | { status: 'missing' } | { status: 'error'; error: unknown; retry: () => void } | { status: 'ready'; map: TripSeatMap; selected: string[]; notice: Notice | null; stale: boolean; hold: SeatHold | null; secondsLeft: number | null; holdsSelection: boolean; canHold: boolean; holding: boolean; releasing: boolean; toggle(seat: TripSeatView): void; holdSelected(): void; release(tripSeatIds: string[] | null): void; dismiss(): void; signIn(): void }`
  - `ticketState(input: { hold: SeatHold | null; selected: TripSeatView[]; notice: Notice | null; onSale: boolean }): { status: string; note: string }`
  - `TicketCard({ trip, status, note, seats }: { trip: TripDetail; status: string; note: string; seats: TripSeatView[] })`: vùng "Vé của bạn", tiêu đề `h2`.
  - `TripSeatSection({ trip, passengers }: { trip: TripDetail; passengers: number | null })` vẽ sơ đồ, vé và thanh đáy.
  - `SeatSelectionBar` thêm `passengers: number | null`; `seatCount(n: number, passengers: number | null): string`.
- Bảng câu của vé, xét từ trên xuống:

| Điều kiện | Trạng thái | Câu |
|---|---|---|
| `hold`, chọn trùng | Đang giữ | Chưa thanh toán. Hết giờ giữ, ghế sẽ mở lại cho khách khác. |
| `hold`, thêm A07 và bỏ A06 | Có thay đổi | Bấm Giữ lại để giữ ghế A07 và trả ghế A06. |
| `hold`, chỉ thêm A07 | Có thay đổi | Bấm Giữ lại để giữ thêm ghế A07. |
| `hold`, chỉ bỏ A06 | Có thay đổi | Bấm Giữ lại để trả ghế A06. |
| `hold`, bỏ chọn hết | Có thay đổi | Chọn ít nhất một ghế, hoặc bấm Bỏ ghế để trả hết. |
| ngừng bán, không `hold` | Ngừng bán | Chuyến đã ngừng bán vé. |
| `notice` là `signedOut` | Hết phiên | Đăng nhập lại để xem ghế bạn đang giữ. |
| `notice` là `expired`, chưa chọn ghế nào | Hết giờ giữ | Chưa thanh toán. Ghế được giữ 10 phút sau khi bấm Tiếp tục. |
| còn lại | Chưa giữ chỗ | Chưa thanh toán. Ghế được giữ 10 phút sau khi bấm Tiếp tục. |

- Chưa chọn ghế: thân vé ghi "Chọn ghế trên sơ đồ, ghế sẽ hiện ở đây." Chuyến chưa có kho ghế: trạng thái "Chưa mở bán", câu "Chuyến này chưa bán vé trên nền tảng.", nút "Tìm chuyến khác", không có thanh đáy.

- [ ] **Step 1: Refactor trước, giao diện chưa đổi.** Chuyển nguyên phần xử lý của `TripSeatSection` vào `useSeatBooking`. Run `npx vitest run src/areas/customer/booking`. Expected: PASS, không sửa test nào. Commit `refactor(frontend): move seat holding out of the seat section`.
- [ ] **Step 2: Write the failing tests**

```tsx
// ticketState.test.ts: mỗi dòng của bảng trên một bài
// SeatSelectionBar.test.tsx
seatCount(2, 2) → '2/2 ghế';  (0, 2) → '0/2 ghế';  (3, 2) → '3 ghế';  (2, null) → '2 ghế'
it('dưới 1 phút thì đổi câu')                         // 42 giây → timer 'Sắp hết giờ, còn 00:42', data-urgent; 60 giây → 'Đang giữ ghế, còn 01:00'
// TripDetailPage.test.tsx
it('số khách đã tìm hiện ở thanh đáy')                // &passengers=2, chọn A01 → '1/2 ghế'
it.each(['0', '9', 'abc', ''])('số khách %j trong link thì bỏ qua') // chọn A01 → '1 ghế', không có '/'
it('vé liệt kê ghế kèm giá, tổng tiền chỉ ở thanh đáy') // chọn A01, B01 → vé có 250.000 và 220.000, không có 470.000
it('chuyến chưa có kho ghế: vé ghi Chưa mở bán, không có thanh đáy')
it('đang tải thì hiện khung xám của sơ đồ và vé')     // 'Đang tải chuyến', rồi 'Đang tải sơ đồ ghế' khi đã có thông tin chuyến
it('không tìm thấy chuyến thì có h1')
it('tab trình duyệt ghi Chọn ghế')                    // 'Chọn ghế · Transportation Platform'
// SeatHoldFlow.test.tsx
it('đổi ghế khi đang giữ thì vé nói giữ gì, trả gì')   // hold A01, A02; bỏ A01, thêm A03 → 'Có thay đổi', 'Bấm Giữ lại để giữ ghế A03 và trả ghế A01.'
it('hết phiên thì vé ghi Hết phiên')
```

- [ ] **Step 3:** Run `npx vitest run src/areas/customer/booking src/areas/customer/pages/TripDetailPage.test.tsx`. Expected: FAIL.
- [ ] **Step 4: Implement.** Màn rộng: sơ đồ 765px, vé 378px, thanh đáy 88px, nội dung thanh thẳng mép 1200px và không ghi mã ghế. Điện thoại: đầu trang hai dòng dính trên cùng (tên điểm rút gọn, quá dài thì cắt bằng dấu ba chấm; "Bước 1/3"), vé nằm dưới sơ đồ, thanh đáy ghi mã ghế và cho xuống dòng để đủ 5 mã. "Bỏ ghế" và "Giữ lại" cao 44px.
- [ ] **Step 5:** Sửa test cũ theo bảng. `npm run verify`. Expected: PASS.
- [ ] **Step 6: Đo trên trình duyệt thật** ở 390×844 khi đang giữ 2 ghế của xe 36 chỗ. Expected: hàng ghế thứ 6 nằm trọn phía trên thanh đáy, trang không cuộn ngang; ở 360×800 cũng không cuộn ngang.
- [ ] **Step 7: Commit** `feat(frontend): show the seats as a ticket beside the map`

---

### Task 10: Tài khoản, Đăng ký nhà xe, trang lỗi (khung 09b–09i, M09)

**Files:**
- Modify: `CustomerAccountPage.tsx`, `ProviderApplicationPage.tsx`, `src/app/pages/NotFoundPage.tsx`, `RouteErrorPage.tsx`
- Create: `CustomerAccountPage.module.css`, `ProviderApplicationPage.module.css`, `src/app/pages/MessagePage.tsx` (+ `.module.css`)
- Test: `CustomerAccountPage.test.tsx`, `ProviderApplicationPage.test.tsx`, `RouteErrorPage.test.tsx`, `src/app/routes.test.tsx`, `src/shared/theme/customerColors.test.ts`

**Interfaces:**
- Consumes: `PatternStrip`, `usePageTitle`, `useCustomerArea`, `titleOrder`.
- Produces: `MessagePage({ title, children }: { title: string; children: ReactNode })`: khung giữa trang, dải hoạ tiết ở đáy.
- Lỗi trong khu Nhà xe hoặc Quản trị cũng ra `RouteErrorPage`: trang này là trang riêng, không phải giao diện của khu đó, nên dùng khung mới.

- [ ] **Step 1: Write the failing tests**

```tsx
it('chỉ Lưu thay đổi là nút đỏ đặc')                  // các nút trong main có data-variant="filled" → đúng ['Lưu thay đổi']
it('thứ tự tiêu đề đúng bậc')                         // h1 Tài khoản; h2 Hồ sơ, Đổi mật khẩu, Hợp tác với chúng tôi; h3 Tài xế, Nhà xe
it('hồ sơ mới có câu giải thích')                      // 'Gửi hồ sơ nhà xe để được duyệt trước khi bán vé.'
it('trang 404 và trang lỗi có đúng một h1')
// src/shared/theme/customerColors.test.ts
it('khu khách hàng không ghi cứng mã màu')             // đọc *.css, *.tsx (trừ *.test.tsx) trong src/areas/customer và src/app/pages: không có /#[0-9a-f]{3,8}\b/i, rgba(
```

- [ ] **Step 2:** Run `npx vitest run src/areas/customer/pages src/app src/shared/theme`. Expected: FAIL.
- [ ] **Step 3: Implement.** Hồ sơ và Đổi mật khẩu hai cột từ 62em. Đăng ký nhà xe một cột 640px, nhãn trạng thái cạnh tiêu đề.
- [ ] **Step 4:** `npm run verify`. Expected: PASS, không sửa test cũ.
- [ ] **Step 5: Commit** `feat(frontend): redesign the account, application and error pages`

---

### Task 11: Impeccable audit và sửa

**Files:** Modify: các file CSS/TSX của Task 1–10 khi audit chỉ ra. Không thêm chức năng.

- [ ] **Step 1: Chụp lại** cả 6 màn ở 1440×900 và 390×844 bằng script chụp đã dùng ở bước 1 (đặt trong scratchpad, cập nhật cách bấm cho giao diện mới), thêm trạng thái trống, đang tải, lỗi, đang giữ, dưới 1 phút.
- [ ] **Step 2:** Chạy `/impeccable audit`, rồi `/impeccable critique` trên các màn này, tập trung độ thoáng, khoảng cách, chữ, trạng thái trống/đang tải/lỗi. Mốc cũ: audit 12/20, critique 23/40.
- [ ] **Step 3: Đo trên trang thật** bằng script trong trình duyệt. Expected: không chữ nào dưới 14px (trừ nhãn 13px thanh dưới), không vùng bấm nào dưới 44px (trừ link trong câu), mọi chữ ≥ 4,5:1 (trừ ngày đã qua trong lịch), không cuộn ngang ở 360, 390, 768, 1024, 1440.
- [ ] **Step 4: Đối chiếu V1–V21** từng mục, ghi "hết" hoặc "còn" kèm ảnh. Expected: V1–V8 hết.
- [ ] **Step 5: Sửa** mọi lỗi P0 và P1; lỗi về hành vi thì viết test trước. P2 trở xuống ghi lại cho người dùng quyết.
- [ ] **Step 6:** `npm run verify`. Expected: PASS. Commit `fix(frontend): address the design audit`.

---

### Task 12: Chuyển động

**Files:** Modify: CSS của `SeatButton`, `CustomerSeatMap`, `BookingSteps`, `FilterPill`, `FilterSheet`, `SeatSelectionBar`. Test: `src/areas/customer/motion.test.ts`.

Đọc `emil:emil-design-eng` và `emil:improve-animations` trước khi làm. Trị số khởi điểm, chỉnh khi xem thật:

| Chỗ | Chuyển động |
|---|---|
| Ghế | nền và viền 120 ms; dấu tích hiện 140 ms từ cỡ 0,8; nhấn thì lún 0,97 trong 100 ms |
| Viên lọc | dùng `RollingPopup` sẵn có, mở từ đúng viên |
| Ngăn kéo | vào 240 ms `cubic-bezier(0.32, 0.72, 0, 1)`, ra 180 ms |
| Tab tầng | vạch chân trượt 200 ms (`FloatingIndicator` của Mantine) |
| Đồng hồ | chỉ đổi màu và biểu tượng khi dưới 1 phút |

- [ ] **Step 1: Write the failing test**

```ts
it('file CSS nào của khu khách hàng có transition hoặc animation thì có prefers-reduced-motion') // đọc mọi *.module.css trong src/areas/customer
```

- [ ] **Step 2:** Run `npx vitest run src/areas/customer/motion.test.ts`. Expected: FAIL nếu còn file thiếu; nếu qua ngay thì thêm chuyển động của ghế trước, rồi chạy lại để thấy test bắt được.
- [ ] **Step 3: Implement.** Chỉ chuyển `transform`, `opacity` và màu. Không có hiệu ứng khi vừa vào trang; vạch chân tab đứng đúng chỗ ngay lần vẽ đầu. Giảm chuyển động: bỏ trượt và phóng, giữ đổi màu và độ mờ.
- [ ] **Step 4: Xem trên trình duyệt thật.** Bấm nhanh 5 ghế liên tiếp, đổi tab giữa lúc vạch đang trượt, đóng ngăn kéo khi đang mở. Expected: không giật, không phải chờ hiệu ứng xong. Lặp lại khi bật `prefers-reduced-motion`.
- [ ] **Step 5:** `npm run verify`. Expected: PASS. Commit `feat(frontend): add light motion to seats, filters and tabs`.

---

## Kiểm tra cuối

- [ ] `npm run verify`. Expected: PASS.
- [ ] `git diff --stat develop -- base-backend src/areas/provider src/areas/admin src/areas/driver src/areas/support` (đường dẫn `src` tính từ `base-frontend`). Expected: trống.
- [ ] Đi hết một lượt trên trang thật, máy tính và điện thoại: tìm → lọc → so sánh → chọn 2 ghế khi chưa đăng nhập → đăng nhập → giữ → đổi ghế → giữ lại → bỏ ghế. Expected: không mất ghế đã chọn, không có lỗi trong console.
