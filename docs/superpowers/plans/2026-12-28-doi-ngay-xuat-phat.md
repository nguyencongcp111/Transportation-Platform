# Đổi ngày xuất phát trên trang kết quả – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khách đổi ngày xuất phát ngay trên trang kết quả tìm chuyến bằng một lịch bật lên, không phải quay ra màn hình tìm kiếm.

**Architecture:** Chỉ có frontend. Hiệu ứng bật lên của popup Tài khoản được tách thành `RollingPopup` dùng chung, rồi `AccountMenu` chuyển sang dùng nó, để hai popup có đúng một cơ chế. Lịch tháng là component dùng chung `MonthCalendar`, dựa trên hàm thuần `monthGrid`. Trang kết quả thêm `DepartureDatePicker` dưới bộ lọc; chọn ngày thì ghi `date` mới vào URL (mục mới trong lịch sử), nên trang tự tìm lại.

**Tech Stack:** React 19, TypeScript, Mantine 9, TanStack Query, React Router, `@tabler/icons-react`, Vitest + Testing Library. Không thêm thư viện.

**Spec:**
- Figma "FE Transportation Platform", trang "Khách hàng & Đăng nhập · Phase 1 · v1", section **Đổi ngày xuất phát**: khung 10, 10b, 10c, 10d và khung "Mô tả chuyển động".
- Popup Tài khoản (cơ chế chuyển động phải giống): `base-frontend/src/shared/ui/AccountMenu.tsx`, `AccountMenu.module.css`; Figma trang "Nhà xe · Phase 1 · v1", section "Thành phần – Tài khoản".
- Quyết định của người dùng (2026-12-28), nguyên văn ý:
  - nút "Đổi ngày xuất phát" ngay dưới bộ lọc;
  - bấm vào hiện popup như cuốn lịch, nền trắng; ngày đang chọn là ô tròn đỏ, số trắng; ngày khác số đen; **ngày đã qua làm mờ**;
  - animation giống popup khách hàng.
- Đề xuất đã nêu với người dùng, không bị phản đối: đổi ngày thì giữ sắp xếp, loại xe, giờ đi, khoảng giá; chỉ bỏ các nhà xe đã tick.

## Global Constraints

- Ngày ở dạng `YYYY-MM-DD`, theo giờ Việt Nam. "Hôm nay" lấy từ `todayInVietnam()` (`src/shared/lib/format.ts`). Backend từ chối ngày đã qua (`TripSearchService`: "The travel date cannot be in the past.").
- Chuyển động (giống popup Tài khoản):
  - mở: khung cuộn ra 220 ms ease-out, rồi nội dung hiện dần 160 ms;
  - đóng: nội dung mờ đi 140 ms ease-in, rồi khung cuộn lại 200 ms ease-in;
  - `prefers-reduced-motion: reduce` thì không có chuyển động.
- Popup đóng khi bấm lại nút, bấm ra ngoài, nhấn Esc (focus trở về nút) hoặc chọn một ngày.
- Màu sắc:
  - ngày đang chọn: nền `brand-6`, số trắng, đậm;
  - ngày khác: màu chữ thường;
  - ngày đã qua: `gray-4`, `disabled`;
  - nút khi mở: nền `brand-0`, chữ `brand-light-color`.
- Chữ hiển thị tiếng Việt. Không thêm dependency (không dùng `@mantine/dates`).
- Frontend phải qua `npm run verify`.
- Commit chỉ lấy file của task: `git add <paths> && git commit -m … -- <paths>`. Index đang có file người dùng đã stage sẵn, không được kéo vào commit.

## Quyết định bổ sung (designer call)

| # | Quyết định |
|---|---|
| D1 | **Hướng bật**: `side="auto"`. Khi mở, đo khoảng trống trên/dưới nút và chiều cao nội dung: đủ chỗ bên dưới thì cuộn xuống như popup Tài khoản, không đủ mà bên trên rộng hơn thì cuộn lên. Trên màn rộng nút nằm cuối cột lọc nên lịch cuộn lên (khung 10b/10c); trên điện thoại lịch cuộn xuống |
| D2 | **Lịch tự dựng**, tuần bắt đầu từ thứ Hai, tiêu đề `Tháng {m}, {yyyy}`, hàng thứ `T2 T3 T4 T5 T6 T7 CN`. Mở ra ở tháng của ngày đang xem. Nút "Tháng trước" khoá khi đang ở tháng của hôm nay hoặc sớm hơn; "Tháng sau" không giới hạn |
| D3 | **Mỗi ngày là một nút**: `aria-label="{d} tháng {m} năm {yyyy}"`, `aria-pressed` cho ngày đang chọn, `disabled` cho ngày trước hôm nay. Ngày đang xem nằm trong quá khứ (link cũ) vẫn hiện ô đỏ |
| D4 | **Chọn ngày**: đóng lịch. Ngày khác ngày đang xem thì `setParams(withDepartureDate(params, date))`, ghi mục mới vào lịch sử để Back quay lại ngày cũ. Chọn lại đúng ngày đang xem thì chỉ đóng. Danh sách so sánh xoá theo luật cũ, vì `searchKey` gồm cả `date` |
| D5 | **`withDepartureDate`** giữ mọi tham số, chỉ thay `date` và xoá mọi `provider` |
| D6 | **Bố cục**: `TripFilterPanel` và nút nằm chung một cột `.side`. Trên màn rộng (≥ 62em), cột rộng 300 px; khung lọc cao vừa nội dung, nếu quá cao thì co lại và tự cuộn, còn nút luôn hiện. Trên điện thoại nút nằm ngay dưới hàng sắp xếp/lọc, rộng hết dòng |

## Review Focus

1. Link cũ có ngày đã qua: lịch mở ở tháng đó, ngày đó vẫn ô đỏ, mọi ngày trước hôm nay khoá, "Tháng trước" khoá (Task 3).
2. Gần nửa đêm: 2026-12-16T17:30Z là 00:30 ngày 17/12 giờ Việt Nam, nên ngày 16 phải khoá (Task 4).
3. Đã tick nhà xe rồi đổi ngày: nhà xe bị bỏ, sắp xếp và loại xe giữ nguyên (Task 4).
4. Nút ở cuối màn hình: lịch cuộn lên, không tràn khỏi cửa sổ; có chỗ bên dưới thì cuộn xuống (Task 1).
5. Đổi ngày xong bấm Back: quay về kết quả ngày cũ (Task 4).
6. Popup Tài khoản sau khi chuyển sang `RollingPopup`: mọi test cũ vẫn qua, cả nút ở thanh điều hướng dưới (mở lên trên) (Task 2).

---

### Task 1: `RollingPopup` dùng chung

**Files:**
- Create: `base-frontend/src/shared/ui/rollingPopup/RollingPopup.tsx`
- Create: `base-frontend/src/shared/ui/rollingPopup/RollingPopup.module.css`
- Create: `base-frontend/src/shared/ui/rollingPopup/chooseSide.ts`
- Modify: `base-frontend/src/shared/ui/index.ts` (export `RollingPopup`)
- Test: `base-frontend/src/shared/ui/rollingPopup/chooseSide.test.ts`
- Test: `base-frontend/src/shared/ui/rollingPopup/RollingPopup.test.tsx`

**Interfaces:**
- Produces:
  - `chooseSide(space: { above: number; below: number }, panelHeight: number, gap = 8): 'above' | 'below'`
    - trả `'below'` khi `below >= panelHeight + gap`;
    - nếu không, trả `'above'` khi `above > below`;
    - còn lại trả `'below'`.
  - `type RollingTriggerProps = { ref: Ref<HTMLButtonElement>; 'aria-expanded': boolean; 'aria-controls': string; onClick: () => void }`
  - `RollingPopup(props: { open: boolean; onOpenChange: (open: boolean) => void; trigger: (props: RollingTriggerProps) => ReactNode; children: ReactNode; side?: 'below' | 'above' | 'auto'; align?: 'start' | 'end'; className?: string; panelClassName?: string } & Omit<HTMLAttributes<HTMLDivElement>, 'children'>)`
    - mặc định `side='below'`, `align='end'`;
    - root `div` nhận `className` và các thuộc tính còn lại (để `data-variant`… đi qua), tự đặt `data-open` và `data-side`;
    - panel luôn có trong DOM, `inert` và `aria-hidden` khi đóng;
    - với `side='auto'`, hướng được chọn trong `onClick` lúc mở: `chooseSide({ above: rect.top, below: window.innerHeight - rect.bottom }, contentEl.offsetHeight)`, trong đó `rect` là `getBoundingClientRect()` của root.
- CSS: chuyển nguyên phần panel, clip, content, thời gian chuyển động và reduced-motion từ `AccountMenu.module.css`; thêm vị trí theo `[data-side]` × `[data-align]`.

- [ ] **Step 1: Write the failing tests**

```ts
// chooseSide.test.ts
it('đủ chỗ bên dưới thì mở xuống', () => expect(chooseSide({ above: 50, below: 400 }, 300)).toBe('below'))
it('vừa khít bên dưới vẫn mở xuống', () => expect(chooseSide({ above: 500, below: 308 }, 300)).toBe('below'))
it('thiếu chỗ dưới, trên rộng hơn thì mở lên', () => expect(chooseSide({ above: 600, below: 120 }, 300)).toBe('above'))
it('cả hai thiếu thì chọn bên rộng hơn', () => expect(chooseSide({ above: 100, below: 200 }, 300)).toBe('below'))
```

```tsx
// RollingPopup.test.tsx — render một RollingPopup có state open, nút "Mở", bên trong nút "Bên trong"; bên ngoài nút "Ngoài"
it('đóng thì nội dung ẩn với trình đọc màn hình')     // aria-expanded false; queryByRole('button', { name: 'Bên trong' }) null
it('bấm nút thì mở, bấm lại thì đóng')                 // aria-expanded true; getByRole('button', { name: 'Bên trong' }) có
it('Esc đóng và trả focus về nút')                     // keyboard('{Escape}') → aria-expanded false, toHaveFocus()
it('bấm ra ngoài thì đóng')                            // user.pointer({ target: Ngoài, keys: '[MouseLeft]' }) → đóng
it('side auto: sát đáy cửa sổ thì mở lên')             // spy getBoundingClientRect của root → {top: 700, bottom: 740}; spy offsetHeight → 300; innerHeight 768 → root data-side="above"
it('side auto: còn chỗ bên dưới thì mở xuống')         // {top: 100, bottom: 140} → data-side="below"
```

- [ ] **Step 2: Run to verify they fail**

Run (từ `base-frontend`): `npx vitest run src/shared/ui/rollingPopup`
Expected: FAIL, không tìm thấy module `./chooseSide`, `./RollingPopup`.

- [ ] **Step 3: Implement** `chooseSide`, `RollingPopup` và CSS theo Interfaces. Hành vi đóng (pointerdown ngoài root, Esc, blur ra khỏi root) chép từ `AccountMenu`, gọi `onOpenChange(false)`.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run src/shared/ui/rollingPopup`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add base-frontend/src/shared/ui && git commit -m "feat(frontend): add a shared rolling popup" -- base-frontend/src/shared/ui
```

---

### Task 2: `AccountMenu` dùng `RollingPopup`

**Files:**
- Modify: `base-frontend/src/shared/ui/AccountMenu.tsx`
- Modify: `base-frontend/src/shared/ui/AccountMenu.module.css` (bỏ phần đã chuyển sang `RollingPopup.module.css`; giữ nút, các biến thể, nội dung)
- Test: `base-frontend/src/shared/ui/AccountMenu.test.tsx` (không đổi; đây là cổng của refactor)

**Interfaces:**
- Consumes: `RollingPopup`, `RollingTriggerProps` (Task 1).
- `variant='tab'` truyền `side="above"` và một `panelClassName` giữ `right: 12px`; các biến thể khác dùng `side="below" align="end"`. Hành vi và giao diện không đổi.

- [ ] **Step 1: Chạy test hiện có để có mốc**

Run: `npx vitest run src/shared/ui/AccountMenu.test.tsx src/shared/ui/ui.test.tsx`
Expected: PASS.

- [ ] **Step 2: Refactor** `AccountMenu` sang `RollingPopup`: bỏ state đóng/mở bằng pointer, Esc, blur trong `AccountMenu`, chỉ giữ `open` và `setOpen` (vẫn cần để `onNavigate` đóng popup).

- [ ] **Step 3: Chạy lại cùng lệnh**

Expected: PASS, không sửa test nào.

- [ ] **Step 4: Xem bằng mắt** — `npm run dev`, mở `/` ở 1440 px và 375 px. Mở popup Tài khoản ở thanh trên và ở thanh dưới: cuộn xuống hoặc lên như trước, nội dung hiện sau khung.

- [ ] **Step 5: Commit**

```bash
git add base-frontend/src/shared/ui && git commit -m "refactor(frontend): run the account popup on the shared rolling popup" -- base-frontend/src/shared/ui
```

---

### Task 3: Lịch tháng `MonthCalendar`

**Files:**
- Create: `base-frontend/src/shared/lib/calendar.ts`
- Create: `base-frontend/src/shared/ui/MonthCalendar.tsx` (+ `MonthCalendar.module.css`)
- Modify: `base-frontend/src/shared/ui/index.ts`
- Test: `base-frontend/src/shared/lib/calendar.test.ts`
- Test: `base-frontend/src/shared/ui/MonthCalendar.test.tsx`

**Interfaces:**
- Produces:
  - `monthGrid(year: number, month: number): (number | null)[][]` — `month` từ 1 đến 12, mỗi tuần 7 ô, tuần bắt đầu thứ Hai; ô ngoài tháng là `null`.
  - `shiftMonth(year: number, month: number, delta: number): { year: number; month: number }`.
  - `MonthCalendar(props: { value: string; min: string; onChange: (date: string) => void })` — theo D2 và D3. Ô tròn 32 px; ngày đang chọn nền `brand-6`, số trắng, đậm; ngày đã qua `gray-4`.

- [ ] **Step 1: Write the failing tests**

```ts
// calendar.test.ts
it('tháng 12/2026 bắt đầu thứ Ba', () => {
  const weeks = monthGrid(2026, 12)
  expect(weeks).toHaveLength(5)
  expect(weeks[0]).toEqual([null, 1, 2, 3, 4, 5, 6])
  expect(weeks[4]).toEqual([28, 29, 30, 31, null, null, null])
})
it('tháng 6/2026 bắt đầu thứ Hai', () => expect(monthGrid(2026, 6)[0]).toEqual([1, 2, 3, 4, 5, 6, 7]))
it('tháng 2/2026 bắt đầu Chủ nhật', () => {
  const weeks = monthGrid(2026, 2)
  expect(weeks[0]).toEqual([null, null, null, null, null, null, 1])
  expect(weeks.at(-1)).toEqual([23, 24, 25, 26, 27, 28, null])
})
it('qua năm', () => {
  expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 })
  expect(shiftMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 })
})
```

```tsx
// MonthCalendar.test.tsx — render <MonthCalendar value="2026-12-24" min="2026-12-20" onChange={spy} />
it('mở ở tháng của ngày đang chọn')           // getByText('Tháng 12, 2026'); T2…CN có
it('ngày đang chọn được đánh dấu')            // button '24 tháng 12 năm 2026' aria-pressed true; '25 tháng 12 năm 2026' aria-pressed false
it('ngày đã qua bị khoá, hôm nay chọn được')   // '19 tháng 12 năm 2026' disabled; '20 tháng 12 năm 2026' enabled
it('chọn ngày gọi onChange')                  // click 26 → spy('2026-12-26')
it('tháng trước khoá ở tháng hiện tại')        // 'Tháng trước' disabled
it('sang tháng sau rồi chọn')                 // click 'Tháng sau' → 'Tháng 1, 2027'; click '3 tháng 1 năm 2027' → spy('2027-01-03'); 'Tháng trước' enabled
it('link cũ: ngày đang xem đã qua')            // value '2026-12-10', min '2026-12-20' → '10 tháng 12 năm 2026' aria-pressed true và disabled
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/shared/lib/calendar.test.ts src/shared/ui/MonthCalendar.test.tsx`
Expected: FAIL, không tìm thấy module.

- [ ] **Step 3: Implement** theo Interfaces. Thứ trong tuần tính bằng `new Date(Date.UTC(year, month - 1, 1)).getUTCDay()` để không phụ thuộc múi giờ máy. So sánh ngày bằng chuỗi `YYYY-MM-DD`.

- [ ] **Step 4: Run to verify they pass** — cùng lệnh, Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add base-frontend/src/shared && git commit -m "feat(frontend): add a month calendar" -- base-frontend/src/shared
```

---

### Task 4: Nút "Đổi ngày xuất phát" trên trang kết quả

**Files:**
- Create: `base-frontend/src/areas/customer/trips/DepartureDatePicker.tsx` (+ `DepartureDatePicker.module.css`)
- Modify: `base-frontend/src/areas/customer/trips/searchParams.ts` (thêm `withDepartureDate`)
- Modify: `base-frontend/src/areas/customer/pages/SearchResultsPage.tsx` (cột `.side`)
- Modify: `base-frontend/src/areas/customer/pages/SearchResultsPage.module.css`
- Modify: `base-frontend/src/areas/customer/trips/TripFilterPanel.module.css` (≥ 62em: `flex: 0 1 auto; min-height: 0` thay `flex: none`)
- Test: `base-frontend/src/areas/customer/trips/searchParams.test.ts` (tạo mới)
- Test: `base-frontend/src/areas/customer/pages/SearchResultsPage.test.tsx`

**Interfaces:**
- Consumes: `RollingPopup` (Task 1), `MonthCalendar` (Task 3), `todayInVietnam()`.
- Produces:
  - `withDepartureDate(params: URLSearchParams, date: string): URLSearchParams` (D5).
  - `DepartureDatePicker(props: { value: string; onChange: (date: string) => void })`.
    - Nút cao 40 px, rộng hết cột, viền như ô lọc, góc 10 px. Bên trong: `IconCalendar`, chữ "Đổi ngày xuất phát", `IconChevronDown`; mũi tên xoay khi mở.
    - Popup `side="auto"`, `align="start"`, chứa `MonthCalendar` với `min={todayInVietnam()}`.
    - Theo D4: chọn ngày thì luôn đóng; chỉ gọi `onChange` khi ngày khác `value`.

- [ ] **Step 1: Write the failing tests**

```ts
// searchParams.test.ts
it('đổi ngày giữ bộ lọc, bỏ nhà xe', () => {
  const before = new URLSearchParams('origin=a&destination=b&date=2026-12-17&passengers=2&sort=PRICE_ASC&category=LIMOUSINE&provider=p1&provider=p2')
  const after = withDepartureDate(before, '2026-12-20')
  expect(after.get('date')).toBe('2026-12-20')
  expect(after.getAll('provider')).toEqual([])
  expect(after.get('sort')).toBe('PRICE_ASC')
  expect(after.get('category')).toBe('LIMOUSINE')
  expect(before.get('date')).toBe('2026-12-17') // không đổi tham số gốc
})
```

```tsx
// SearchResultsPage.test.tsx — beforeEach: vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-16T03:00:00Z')); afterEach: vi.useRealTimers()
// URL có sẵn date=2026-12-17
it('đổi ngày xuất phát ngay trên trang kết quả')
// bấm 'Đổi ngày xuất phát' → aria-expanded true; thấy 'Tháng 12, 2026'; '17 tháng 12 năm 2026' aria-pressed true; '15 tháng 12 năm 2026' disabled; '16 tháng 12 năm 2026' enabled
// bấm '20 tháng 12 năm 2026' → router.state.location.search chứa 'date=2026-12-20'; thấy 'Ngày 20/12/2026 · 2 khách'; có request '/trips/search?…date=2026-12-20'; nút aria-expanded false
it('đổi ngày bỏ nhà xe đã tick, giữ sắp xếp')  // URL thêm &sort=PRICE_ASC&provider=<PROVIDER_ID> → sau khi chọn 20: không còn 'provider=', còn 'sort=PRICE_ASC'
it('chọn lại đúng ngày đang xem thì chỉ đóng lịch') // bấm '17 tháng 12 năm 2026' → location.key không đổi; nút aria-expanded false
it('Back quay về ngày cũ')                       // chọn 20 rồi act(() => router.navigate(-1)) → thấy 'Ngày 17/12/2026 · 2 khách'
it('hôm nay tính theo giờ Việt Nam')             // setSystemTime('2026-12-16T17:30:00Z') → '16 tháng 12 năm 2026' disabled, '17 tháng 12 năm 2026' enabled
it('Esc đóng lịch, focus về nút')                // keyboard('{Escape}') → aria-expanded false, nút toHaveFocus()
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/areas/customer/trips/searchParams.test.ts src/areas/customer/pages/SearchResultsPage.test.tsx`
Expected: FAIL, thiếu `withDepartureDate` và nút "Đổi ngày xuất phát". Các test cũ của trang vẫn PASS.

- [ ] **Step 3: Implement** theo Interfaces và D6. `onChange` của trang là `(date) => setParams(withDepartureDate(params, date))`, không có `replace`.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run src/areas/customer src/shared`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add base-frontend/src && git commit -m "feat(frontend): change the departure date from the search results" -- base-frontend/src
```

---

### Task 5: Kiểm tra toàn bộ và so với Figma

**Files:** không thêm; chỉ sửa nếu phát hiện lỗi.

- [ ] **Step 1:** `npm run verify` (từ `base-frontend`). Expected: typecheck, lint, format, test, build đều qua.
- [ ] **Step 2: Chạy thật** — bật PostgreSQL, transport, booking, gateway, `npm run dev`. Tìm một tuyến có chuyến (ví dụ Bến xe Cầu Rào → Bến xe Mỹ Đình, ngày hôm nay).
  - **1440 px:** nút nằm ngay dưới khung lọc, lịch cuộn lên với 220 ms rồi hiện nội dung với 160 ms (khung 10, 10b, 10c). Chọn ngày mai thì tiêu đề và danh sách đổi theo (khung 10d). Bấm Back thì về ngày cũ.
  - **375 px:** nút ngay dưới hàng sắp xếp/lọc, lịch cuộn xuống và không tràn ngang.
  - Đóng bằng Esc, bấm ra ngoài, bấm lại nút; popup Tài khoản vẫn mở và đóng như cũ.
- [ ] **Step 3: Commit** các sửa lỗi phát sinh (nếu có), mỗi lỗi một commit `fix(frontend): …`.
