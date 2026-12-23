# UI Phase 1 – Frontend Implementation Plan (2/2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khu vực Nhà xe, Admin, đăng nhập/đăng ký và tra chuyến xe của khách có giao diện đúng thiết kế Figma Phase 1, giữ nguyên các chức năng đang có.

**Architecture:** Phần dùng chung (theme đỏ, khung có sidebar thu gọn, khung trang, bảng cuộn, hộp thoại, donut) nằm trong `shared/`; mỗi khu vực chỉ ghép lại các trang của mình. Trên máy tính, trang không cuộn: tiêu đề, bộ lọc và tên cột đứng yên, chỉ vùng danh sách cuộn. Form thêm/sửa tuyến và chuyến thành pop-up nhưng giữ nguyên đường dẫn cũ nhờ route lồng nhau.

**Tech Stack:** React 19, TypeScript, Mantine 9, CSS modules, TanStack Query, React Router, Tabler icons, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-23-ui-phase-1-design.md` (yêu cầu, mã màn hình Figma, mọi giá trị màu và kích thước). Làm sau `docs/superpowers/plans/2026-12-23-ui-phase-1-backend.md`.

## Quyết định bổ sung (designer call)

| # | Quyết định |
|---|---|
| F1 | **Màu chủ đạo đổi từ xanh sang đỏ cho toàn ứng dụng** (theme `primaryColor`), nên Tài xế và Hỗ trợ cũng đổi màu nút. Bố cục hai khu vực đó giữ nguyên vì chưa có thiết kế |
| F2 | **Tỉ lệ che 80%** tính theo phần trăm vùng nền nên đúng ở mọi cỡ màn hình máy tính. Màn hình hẹp hơn 48em (62em ở trang kết quả của khách): khối chiếm hết bề ngang và **cả trang cuộn** như hiện nay, vì phần khoá sẽ che gần hết danh sách trên điện thoại |
| F3 | **Màn hình thấp:** vùng danh sách cao tối thiểu 200px; không đủ chỗ thì khối nội dung cuộn, không bị cắt mất nút |
| F4 | **Trạng thái thu gọn sidebar** lưu trong `localStorage` (`tp.sidebar.collapsed`), dùng chung cho Nhà xe và Admin. Khi thu gọn, mỗi mục có tooltip và nhãn cho trình đọc màn hình. Trên điện thoại vẫn là menu trượt |
| F5 | **Pop-up không đóng khi bấm ra ngoài**, để không mất dữ liệu đang nhập; đóng bằng Huỷ, nút × hoặc Esc. Trên điện thoại pop-up chiếm cả màn hình |
| F6 | **Đường dẫn giữ nguyên:** `/provider/routes/new`, `/provider/routes/:id`, `/provider/trips/new`, `/provider/trips/:id` mở pop-up trên danh sách. Link cũ và nút Back vẫn dùng được; đóng pop-up chuyến giữ nguyên bộ lọc |
| F7 | **Pattern lớn** dùng một file SVG làm `mask` rồi tô màu bằng CSS, không cần hai bản trắng/đỏ. **Pattern nhỏ của khách** xuất PNG 2x (250 KB) vì bản SVG nặng 1,1 MB. **Ảnh đăng nhập** chuyển sang JPEG (114 KB thay cho 1,6 MB). Các file này được chép vào `src/`, thư mục `docs/assets/` không đổi |
| F8 | **Sơ đồ tự tạo:** ghế chưa đổi tên được đánh số `A01, A02…` theo thứ tự hàng rồi cột và tự đánh lại khi thêm, bớt; ghế đã đổi tên giữ tên nhưng vẫn chiếm số thứ tự (A05, VIP 06, A07). Bấm ô trống để thêm ghế đúng chỗ đó, ví dụ chừa lối đi |
| F9 | **Giảm hàng/cột không tự giảm số ghế** mà báo vượt tối đa, đúng yêu cầu "kiểm tra khi số ghế vượt quá". Trả lại hàng/cột thì hết lỗi |
| F10 | **Donut** là SVG tự vẽ. Bảng số liệu bên cạnh có đủ nhãn, số và tỉ lệ nên không phải phân biệt bằng màu |
| F11 | **Tổng quan admin:** tổng nhà xe = đang hoạt động + chờ duyệt + dừng hoạt động, không tính hồ sơ bị từ chối. Một service lỗi thì chỉ thẻ của service đó hiện "—" |

**Khác với Figma:** ô "Tìm điểm dừng" ghi "Nhập ít nhất 2 ký tự" vì API chỉ tìm theo tên; danh sách chuyến trống ghi "Đổi bộ lọc, hoặc bấm “Thêm chuyến” để tạo chuyến mới." vì danh sách luôn có lọc ngày.

## Global Constraints

- Chạy trong `base-frontend/`; cổng chất lượng `npm run verify`. **Không thêm dependency.**
- `app → areas → shared`; các khu vực không import nhau. Component Mantine dùng trực tiếp, không bọc 1-1.
- Màu, kích thước, opacity lấy đúng bảng "Giá trị thiết kế" của spec. Màu dùng lại từ hai chỗ trở lên thì khai báo trong theme hoặc biến CSS.
- Chữ hiển thị là tiếng Việt, đúng như Figma. Trạng thái và nút bán: "Đang bán", "Dừng bán", "Nháp", "Mở bán", "Mở bán lại".
- **Không bỏ chức năng nào đang có:** test cũ chỉ được sửa cách tìm phần tử hoặc câu chữ đã đổi, không xoá hay nới điều kiện. Khi pop-up mở trên danh sách, tìm phần tử bằng `within(await screen.findByRole('dialog', { name }))`.
- jsdom không tính bố cục, nên mọi yêu cầu về cuộn, tỉ lệ và opacity được kiểm tra trong trình duyệt ở Task 12.
- Làm trên nhánh `base`; commit với đường dẫn cụ thể, không đụng `docs/product/`, `docs/assets/`, `.idea/`, `docs/private/`. Không push. Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Viết tắt: `S` = `src/shared`, `P` = `src/areas/provider`, `AD` = `src/areas/admin`, `C` = `src/areas/customer`.

## Review Focus

1. Màn hình laptop thấp (1366×640) ở trang Chuyến xe nhiều bộ lọc: vẫn thấy và cuộn được danh sách (Task 12).
2. Đang nhập dở form rồi bấm nhầm ra ngoài pop-up → dữ liệu còn nguyên (Task 1).
3. Đổi tên ghế thành `A33` rồi thêm hàng khiến ghế mới cũng là `A33` → báo trùng trước khi gửi (Task 5).
4. Bàn phím: cuộn được bảng, đóng pop-up xong tiêu điểm quay về nút đã mở (Task 1, 2).
5. ride-service không chạy → Tổng quan admin vẫn hiện tài khoản và nhà xe (Task 3).

---

### Task 1: Theme đỏ và khung Nhà xe/Admin

**Files:**
- Create: `S/ui/DashboardShell.tsx`, `S/ui/DashboardShell.module.css`, `S/ui/DashboardShell.test.tsx`, `S/ui/FormDialog.tsx`, `S/ui/FormDialog.test.tsx`, `S/assets/triangle-pattern.svg` (chép từ `docs/assets/frontend/`)
- Modify: `S/theme/theme.ts`, `S/ui/index.ts`, `P/ProviderLayout.tsx`, `AD/AdminLayout.tsx`

**Interfaces:**
- Produces:
  - `DashboardShell(props: { title: string; homePath: string; navItems: { label: string; to: string; icon: Icon }[] })`, tự gọi `<Outlet />`.
  - `FormDialog(props: { title: string; size?: ModalProps['size']; onClose: () => void; children: ReactNode })`: mở suốt thời gian được mount.
  - Theme: màu `brand` mười sắc độ `#FBE9EA #F5CDD0 #EBA3A8 #E0757C #D64A53 #C92A35 #B3141F #9C101A #8B0F1A #47060C`, `primaryShade: 6`, `black: '#241416'`.

- [ ] **Step 1: Viết test**

```tsx
// DashboardShell.test.tsx, qua renderRoute('/provider', { signedInAs: 'provider' })
it('thu gọn sidebar vẫn đọc được tên mục và nhớ lựa chọn')
// bấm "Thu gọn thanh bên" → nút thành "Mở rộng thanh bên"; link "Chuyến xe" vẫn tìm được bằng role + name;
// localStorage 'tp.sidebar.collapsed' = 'true'; render lại '/admin' → vẫn thu gọn
it('đánh dấu mục đang mở')   // '/provider/trips/new' → link "Chuyến xe" có aria-current="page", "Tổng quan" thì không

// FormDialog.test.tsx
it('bấm ra ngoài không đóng, Esc và nút đóng thì đóng')
it('đóng xong trả tiêu điểm về nút đã mở')
```

- [ ] **Step 2: Chạy** `npx vitest run src/shared/ui` → FAIL.
- [ ] **Step 3: Viết `FormDialog`** bằng `Modal` với `opened`, `closeOnClickOutside={false}`, `fullScreen` khi khớp `(max-width: 48em)`, nút đóng nhãn "Đóng". Vì component bị gỡ ngay khi đóng, tự ghi nhớ `document.activeElement` lúc mount và trả tiêu điểm lúc unmount nếu phần tử còn trong trang.
- [ ] **Step 4: Viết `DashboardShell`** bằng `AppShell`, `navbar.width` là 260 hoặc 72. Tiêu đề khu vực và nút thu gọn nằm trên đầu sidebar; "Khu vực", tên người dùng, "Đăng xuất" nằm góc phải trên nền đỏ. Vùng nền là lưới ba hàng `minmax(56px, 8.67dvh) minmax(0, 1fr) 4.89dvh`, khối nội dung rộng `92.54%`, `overflow-y: auto`. Pattern:

```css
.pattern {
  position: absolute; right: 0; bottom: 0; width: 66%; aspect-ratio: 1024 / 843;
  background: #fff; opacity: 0.9; pointer-events: none;
  mask: url('../assets/triangle-pattern.svg') right bottom / contain no-repeat;
}
.sidebarPattern {
  position: absolute; left: 0; bottom: 0; width: 368px; aspect-ratio: 1024 / 843;
  background: var(--mantine-color-brand-8); transform: scaleX(-1); pointer-events: none;
  mask: url('../assets/triangle-pattern.svg') center / contain no-repeat;
}
```

  Danh sách mục nằm trên pattern và tự cuộn khi màn hình thấp.
- [ ] **Step 5: Rút gọn** `ProviderLayout` và `AdminLayout` còn danh sách mục và `<DashboardShell …/>`. Tên mục "Hạng ghế & Loại xe". Export hai component mới trong `S/ui/index.ts`.
- [ ] **Step 6: Chạy** `npm run verify` → xanh.
- [ ] **Step 7: Commit** `feat(frontend): add the red dashboard shell with a collapsible sidebar`.

### Task 2: Khung trang, bảng cuộn, thẻ số liệu, donut

**Files:**
- Create: `S/ui/{PageFrame,ScrollTable,Panel,StatCard,DonutChart}.tsx`, `S/ui/{PageFrame,ScrollTable,Panel,DonutChart}.module.css`, `S/ui/donut.ts`, `S/ui/donut.test.ts`
- Modify: `S/ui/index.ts`, `S/ui/ui.test.tsx`

**Interfaces:**
- Produces:

```ts
PageFrame(props: { title: string; description?: string; actions?: ReactNode; toolbar?: ReactNode; scroll?: boolean; children: ReactNode })
ScrollTable(props: { label: string; minWidth: number; columns: { label: string; hidden?: boolean; width?: number }[]; footer?: ReactNode; children: ReactNode })
Panel(props: { children: ReactNode; className?: string })            // trắng 86%, bo 14px
StatCard(props: { icon: Icon; label: string; value: string | null; note: string })   // value null → "—"
DonutChart(props: { title: string; unit: string; statusLabel: string; countLabel: string; segments: Segment[] })
type Segment = { label: string; value: number; color: string }
donutShares(values: number[]): { fraction: number; percent: string }[]
```

- [ ] **Step 1: Viết test**

```ts
// donut.test.ts
expect(donutShares([56, 6, 8]).map((s) => s.percent)).toEqual(['80%', '8,6%', '11,4%'])
expect(donutShares([0, 0, 0]).map((s) => s.percent)).toEqual(['0%', '0%', '0%'])
expect(donutShares([5, 0, 0])[0]).toEqual({ fraction: 1, percent: '100%' })
```

```tsx
// ui.test.tsx
it('ScrollTable là vùng cuộn được bằng bàn phím')  // role "region" có tên, tabIndex 0; cột hidden vẫn có tên cột cho trình đọc màn hình
it('DonutChart có bảng số liệu đi kèm')            // hàng "Đang bán" có "56" và "80%"; tổng "70" ở giữa
it('DonutChart khi chưa có số liệu')               // toàn 0 → tổng "0", vòng xám, không có lát nào
it('StatCard hiện — khi không có số liệu')
```

- [ ] **Step 2: Chạy** `npx vitest run src/shared/ui` → FAIL.
- [ ] **Step 3: Viết mã**
  - `PageFrame`: cột flex cao 100% khối nội dung; tiêu đề (dùng `PageHeader`) và `toolbar` không co; phần còn lại `flex: 1; min-height: 200px`, cuộn khi có `scroll`.
  - `ScrollTable`: khung `Panel` chứa vùng `overflow: auto`, `Table` có `stickyHeader`; hàng tên cột nền đục `#F6F1F1` để dữ liệu không lộ phía sau khi cuộn. `footer` (nút "Xem thêm") nằm trong vùng cuộn, sau hàng cuối.
  - `DonutChart`: các `<circle>` cùng tâm dùng `stroke-dasharray`, bắt đầu từ 12 giờ, khe trắng 2px (chỉ khi có từ hai lát), mỗi lát có `<title>`; SVG `aria-hidden` vì bảng bên cạnh đã đủ dữ liệu. Phần trăm làm tròn một chữ số, định dạng `vi-VN`.
- [ ] **Step 4: Chạy lại lệnh ở Step 2** → PASS. `npm run verify` xanh.
- [ ] **Step 5: Commit** `feat(frontend): add fixed-header tables and a donut chart`.

### Task 3: Hai trang Tổng quan

**Files:**
- Create: `P/overview/{api,types}.ts`, `AD/overview/api.ts`, `P/pages/ProviderDashboardPage.test.tsx`, `AD/pages/AdminDashboardPage.test.tsx`
- Modify: `P/pages/ProviderDashboardPage.tsx`, `AD/pages/AdminDashboardPage.tsx`

**Interfaces:**
- Consumes: `GET /api/providers/me/overview` (plan backend, Task 6); `StatCard`, `DonutChart`, `Panel`, `PageFrame`.
- Produces: `useProviderOverview()` (khoá `['provider','overview']`), `useCount(path: string)` (khoá `['admin','count',path]`, gọi với `size=1`, trả `totalElements`). Cả hai `staleTime: 0`.

- [ ] **Step 1: Viết test**

```tsx
// ProviderDashboardPage: trips {56, 6, 8}, routes {12, 14}, vehicles {13, 15}, tên "Nhà xe Demo Bắc Nam"
it('hiện tên nhà xe, trạng thái, người đại diện và số liệu')
// "Nhà xe Demo Bắc Nam", "Đang hoạt động", "Người đại diện:" + họ tên tài khoản đăng nhập, "56", "trên 14 tuyến", "trên 15 xe", donut "80%"
it('tài khoản chưa thuộc nhà xe được duyệt thì báo lỗi')  // 403 PROVIDER_ACCESS_DENIED → "Tài khoản chưa thuộc nhà xe đã được duyệt."

// AdminDashboardPage: ACTIVE 1248/1263, APPROVED 24, PENDING 5, SUSPENDED 3, tài xế 86/92
it('hiện bốn số liệu và donut nhà xe')
// "1.248", "trên 1.263 tài khoản", "24", "trên 32 nhà xe", "5", "86", "trên 92 tài xế"; donut "75%", "15,6%", "9,4%"
it('ride-service lỗi thì các số liệu khác vẫn hiện')       // /drivers trả 503 → thẻ tài xế "—", các thẻ khác đúng
```

- [ ] **Step 2: Chạy** `npx vitest run src/areas/provider/pages/ProviderDashboardPage.test.tsx src/areas/admin/pages/AdminDashboardPage.test.tsx` → FAIL.
- [ ] **Step 3: Viết hai trang** theo `9:1038` và `13:1777`. Nhãn trạng thái: `APPROVED` "Đang hoạt động" (xanh), `SUSPENDED` "Dừng hoạt động" (xám). Donut admin: đang hoạt động, chờ duyệt, dừng hoạt động. Một trong ba số nhà xe lỗi thì khung donut hiện `ErrorFallback` có "Thử lại".
- [ ] **Step 4: Chạy lại lệnh ở Step 2** → PASS.
- [ ] **Step 5: Commit** `feat(frontend): show provider and admin overviews`.

### Task 4: Tuyến đường

**Files:**
- Create: `P/pages/RouteDialog.tsx` (chuyển từ `RouteEditPage.tsx`; đổi tên cả file test)
- Delete: `P/pages/RouteEditPage.tsx`
- Modify: `P/pages/RouteListPage.tsx`, `P/routes.tsx`, `P/catalog/StopPicker.tsx`, `P/pages/RouteListPage.test.tsx`

**Interfaces:**
- Consumes: `RouteSummary.firstStopAddress/lastStopAddress`, `placeOf` (plan backend, Task 1–2); `PageFrame`, `ScrollTable`, `FormDialog`.
- Produces: `RouteListPage` gọi `<Outlet />`; route `routes` có con `new` và `:routeId`, cả hai dùng `RouteDialog`.

- [ ] **Step 1: Viết test**

```tsx
it('danh sách hiện địa chỉ đầy đủ của điểm đầu và điểm cuối')  // "P. Từ Liêm, Hà Nội" và "P. Hoa Lư, Ninh Bình"
it('danh sách trống báo Không có tuyến đường')                 // + "Bấm “Thêm tuyến” để tạo tuyến đầu tiên."; không có bảng
it('Thêm tuyến mở pop-up trên danh sách, Huỷ thì về danh sách') // dialog "Thêm tuyến"; URL /routes/new rồi /routes
it('lưu tuyến xong pop-up đóng và danh sách có tuyến mới')
```

- [ ] **Step 2: Chạy** `npx vitest run src/areas/provider/pages/Route` → FAIL.
- [ ] **Step 3: Viết mã** theo `9:1417`, `9:1723`. Cột: Tên tuyến, Lộ trình (hai dòng: tên và địa chỉ, giữa là →), Số điểm dừng, Trạng thái, thao tác. Mỗi điểm dừng trong pop-up hiện `placeOf`. Pop-up rộng 860px. Lỗi tải tuyến khi sửa hiện ngay trong pop-up.
- [ ] **Step 4: Chạy lại lệnh ở Step 2** → PASS, kể cả các test cũ của form tuyến.
- [ ] **Step 5: Commit** `feat(frontend): edit routes in a dialog over the list`.

### Task 5: Danh sách sơ đồ ghế và pop-up tạo sơ đồ

**Files:**
- Create: `P/fleet/seatGrid.ts`, `P/fleet/seatGrid.test.ts`, `P/fleet/seatNames.ts`, `P/fleet/SeatGridEditor.tsx`, `P/fleet/SeatGridEditor.module.css`, `P/fleet/SeatLayoutDialog.tsx`
- Modify: `P/pages/SeatLayoutListPage.tsx`, `P/pages/SeatLayoutListPage.test.tsx`, `P/fleet/api.ts`, `P/catalog/catalogErrors.ts`

**Interfaces:**
- Consumes: `POST /providers/me/seat-layouts/custom`, `SeatLayoutSummary.decks/rows/cols` (plan backend, Task 3).
- Produces:

```ts
// seatGrid.ts: hàm thuần, không đổi tham số đầu vào
type GridSeat = { row: number; col: number; name?: string }
type GridDraft = { rows: number; cols: number; count: number; seats: GridSeat[] }
const MAX_ROWS = 16, MAX_COLS = 6
newGrid(rows: number, cols: number): GridDraft                       // kín ghế
resize(draft, patch: Partial<Pick<GridDraft, 'rows' | 'cols' | 'count'>>): GridDraft
addSeat(draft, row, col) / removeSeat(draft, row, col): GridDraft
addToRow(draft, row) / removeFromRow(draft, row) / addToCol(draft, col) / removeFromCol(draft, col): GridDraft
renameSeat(draft, row, col, name: string): GridDraft
seatCodes(draft): { row: number; col: number; seatCode: string }[]   // theo hàng rồi cột
gridProblem(draft): string | null
// seatNames.ts: dùng lại ở Task 6
cleanSeatName(text: string): string
seatNameError(name: string, otherCodes: string[]): string | null
// SeatGridEditor
SeatGridEditor(props: { value: GridDraft; onChange: (next: GridDraft) => void })
// useFleetActions()
createCustomSeatLayout(input: { name: string; rows: number; cols: number; seatCount: number; defaultSeatClassId: string; seats: { seatCode: string; row: number; col: number }[] }): Promise<SeatLayout>
```

- [ ] **Step 1: Viết `seatGrid.test.ts`**

```ts
const codeAt = (d: GridDraft, row: number, col: number) =>
  seatCodes(d).find((s) => s.row === row && s.col === col)?.seatCode

it('đánh số theo hàng rồi cột, bỏ qua ô trống', () => {
  let d = newGrid(8, 4)
  d = removeSeat(removeSeat(removeSeat(d, 1, 4), 8, 2), 8, 3)
  expect(d.count).toBe(29)
  expect(codeAt(d, 1, 3)).toBe('A03')
  expect(codeAt(d, 2, 1)).toBe('A04')
  expect(codeAt(d, 8, 4)).toBe('A29')
})
it('ghế đã đổi tên giữ tên và vẫn chiếm số', () => {
  const d = renameSeat(removeSeat(newGrid(8, 4), 1, 4), 2, 3, ' VIP  06 ')
  expect(codeAt(d, 2, 3)).toBe('VIP 06')
  expect(codeAt(d, 2, 4)).toBe('A07')
})
it('giảm số ghế thì bớt từ cuối, tăng thì lấp ô trống đầu tiên', () => {
  const d = resize(newGrid(8, 4), { count: 29 })
  expect(seatCodes(d).at(-1)).toEqual({ row: 8, col: 1, seatCode: 'A29' })
  expect(codeAt(resize(removeSeat(d, 1, 4), { count: 29 }), 1, 4)).toBe('A04')
})
it('vượt số ghế tối đa thì báo lỗi, thêm hàng lại thì hết', () => {
  const small = resize(newGrid(8, 4), { rows: 7 })
  expect(gridProblem(small)).toBe(
    '32 ghế vượt quá tối đa 28 ghế (7 hàng × 4 cột). Giảm số ghế hoặc thêm hàng, cột.',
  )
  const back = resize(small, { rows: 8 })
  expect(gridProblem(back)).toBeNull()
  expect(back.seats).toHaveLength(32)
})
it('bớt, thêm ghế theo hàng và cột', () => {
  const d = removeFromRow(newGrid(2, 3), 1)            // bỏ ghế phải nhất của hàng 1
  expect(d.seats).not.toContainEqual({ row: 1, col: 3 })
  expect(addToRow(d, 1).count).toBe(6)
  expect(removeFromCol(newGrid(2, 3), 1).seats).not.toContainEqual({ row: 2, col: 1 }) // ghế dưới cùng của cột
  expect(addToRow(newGrid(2, 3), 1).count).toBe(6)     // hàng đã đầy: không đổi
})
it('số tự đánh trùng tên đã đặt thì báo', () => {
  const d = resize(renameSeat(newGrid(8, 4), 1, 1, 'a33'), { rows: 9, count: 33 })
  expect(gridProblem(d)).toBe('Có hai ghế cùng tên “A33”.')
})
it('không có ghế nào', () => {
  expect(gridProblem(resize(newGrid(1, 1), { count: 0 }))).toBe('Sơ đồ cần ít nhất 1 ghế.')
})
```

  Tên ghế (cùng file): `seatNameError('', [])` và `seatNameError('A,1', [])` → "Tên ghế gồm 1–10 chữ, số, dấu cách, dấu chấm hoặc gạch ngang."; `seatNameError('vip  1', ['VIP 1'])` → "Tên ghế này đã có trong sơ đồ."; `seatNameError('Ghế 1', ['A01'])` → `null`.

- [ ] **Step 2: Viết test trang**

```tsx
it('danh sách hiện kích thước')            // "2 tầng · 6 hàng × 3 cột" và "8 hàng × 4 cột" (một tầng thì không ghi tầng)
it('danh sách trống báo Không có sơ đồ ghế')
it('tạo sơ đồ giường nằm 2 tầng gửi deckSeatClassIds cho tầng 2')   // test cũ, mở pop-up trước
it('tự tạo sơ đồ: đổi số ghế, bỏ ghế, đổi tên rồi gửi đúng body')
// tab "Tự tạo sơ đồ"; 2 hàng × 2 cột, số ghế 4; bấm ghế A04 → "Bỏ ghế này"; bấm A01 → "Tên ghế" = "VIP 01" → "Đổi tên"
// body: { name, rows: 2, cols: 2, seatCount: 3, defaultSeatClassId, seats: [{seatCode:'VIP 01',row:1,col:1},{'A02',1,2},{'A03',2,1}] }
it('số ghế vượt quá tối đa thì hiện lỗi và không gọi API')          // 35 ghế, 8 × 4 → câu báo lỗi có "tối đa 32 ghế"
it('SEAT_COUNT_EXCEEDS_GRID từ server hiện tiếng Việt')
```

- [ ] **Step 3: Chạy** `npx vitest run src/areas/provider/fleet src/areas/provider/pages/SeatLayoutListPage.test.tsx` → FAIL.
- [ ] **Step 4: Viết mã** theo `9:2079`, `9:2366`, `9:2598`, `9:3050`.
  - Mở pop-up với 8 hàng × 4 cột, 32 ghế. "Số hàng", "Số cột" là `NumberInput` có nút −/+; "Số ghế" ghi chú "Tối đa 32 ghế (8 hàng × 4 cột).", khi vượt thì thay bằng lỗi của `gridProblem`.
  - Nhãn nút: "Bớt ghế ở hàng 1", "Thêm ghế ở hàng 1", "Bớt ghế ở cột 1", "Thêm ghế ở cột 1"; ô trống "Thêm ghế hàng 1 cột 4"; ghế "Ghế A01".
  - Chuyển qua lại giữa hai tab giữ nguyên dữ liệu đã nhập ở mỗi tab. Tạo xong chuyển tới trang chi tiết như hiện nay.
  - `catalogErrors`: `SEAT_COUNT_EXCEEDS_GRID` "Số ghế vượt quá số hàng × số cột.", `SEAT_CODE_TAKEN` "Tên ghế này đã có trong sơ đồ.", `SEAT_LAYOUT_IN_USE` "Sơ đồ đang dùng cho chuyến mở bán, không đổi được tên ghế và hạng ghế."
- [ ] **Step 5: Chạy lại lệnh ở Step 3** → PASS.
- [ ] **Step 6: Commit** `feat(frontend): draw a custom seat layout`.

### Task 6: Chi tiết sơ đồ và đổi tên ghế

**Files:**
- Modify: `P/pages/SeatLayoutDetailPage.tsx`, `P/fleet/SeatMap.tsx`, `P/fleet/api.ts`, `P/pages/SeatLayoutDetailPage.test.tsx`

**Interfaces:**
- Consumes: `cleanSeatName`, `seatNameError` (Task 5); `PUT …/seat-layouts/{id}/seat-name` (plan backend, Task 4).
- Produces: `useFleetActions().renameSeat(layoutId: string, seatCode: string, newSeatCode: string): Promise<SeatLayout>`, ghi kết quả vào cache như `assignSeats`.

- [ ] **Step 1: Viết test**

```tsx
it('chọn một ghế thì đổi được tên')
// chọn A01 → ô "Tên ghế" có sẵn "A01"; nhập "VIP 01", "Đổi tên" → PUT { seatCode: 'A01', newSeatCode: 'VIP 01' };
// nút "Ghế VIP 01, Thường" đang được chọn (aria-pressed true)
it('chọn nhiều ghế thì không có ô đổi tên')
it('tên đã có trong sơ đồ thì báo lỗi, không gọi API')   // "a02" → "Tên ghế này đã có trong sơ đồ."
```

  Test cũ "sơ đồ đang dùng thì khoá chỉnh sửa" dùng câu mới của `SEAT_LAYOUT_IN_USE` và kiểm tra thêm không có ô "Tên ghế".

- [ ] **Step 2: Chạy** `npx vitest run src/areas/provider/pages/SeatLayoutDetailPage.test.tsx` → FAIL.
- [ ] **Step 3: Viết mã** theo `9:3478`: `PageFrame scroll`, mô tả "2 tầng · 6 hàng × 3 cột · 36 chỗ", có link quay lại danh sách. Trong `SeatMap`, nút ghế rộng tối thiểu 64px và tự rộng theo tên; mọi ô trong lưới bằng nhau.
- [ ] **Step 4: Chạy lại lệnh ở Step 2** → PASS.
- [ ] **Step 5: Commit** `feat(frontend): rename seats of a layout`.

### Task 7: Hạng ghế & Loại xe, Xe

**Files:**
- Create: `P/fleet/{SeatClassDialog,VehicleTypeDialog,VehicleDialog}.tsx`
- Modify: `P/pages/FleetSettingsPage.tsx`, `P/pages/VehicleListPage.tsx` và hai file test

**Interfaces:**
- Produces: `SeatClassDialog(props: { existing: SeatClass | null; onClose: () => void })`, `VehicleTypeDialog(props: { existing: VehicleType | null; onClose })`, `VehicleDialog(props: { existing: Vehicle | null; onClose })`.

- [ ] **Step 1: Viết test**

```tsx
it('hai danh sách riêng, mỗi bên có nút thêm')    // region "Hạng ghế" và "Loại xe"; nút "Thêm hạng ghế", "Thêm loại xe"
it('mỗi danh sách trống báo riêng')               // "Không có hạng ghế", "Không có loại xe"
it('sửa hạng ghế mở pop-up có sẵn dữ liệu, lưu xong thì đóng')
it('danh sách xe trống báo Không có xe')
it('lưu xe lỗi thì pop-up vẫn mở và giữ dữ liệu')  // 409 PLATE_ALREADY_REGISTERED → ô biển số còn nguyên giá trị
```

- [ ] **Step 2: Chạy** `npx vitest run src/areas/provider/pages/FleetSettingsPage.test.tsx src/areas/provider/pages/VehicleListPage.test.tsx` → FAIL.
- [ ] **Step 3: Viết mã** theo `9:3691`, `9:4026`, `9:4260`, `16:10886`, `16:12196`. Hai danh sách nằm hai cột, mỗi cột cuộn riêng; dưới 62em xếp chồng. Giữ quy tắc tiện ích, kiểm tra biển số và thông báo lỗi hiện có.
- [ ] **Step 4: Chạy lại lệnh ở Step 2** → PASS.
- [ ] **Step 5: Commit** `feat(frontend): split seat classes and vehicle types, add vehicles in a dialog`.

### Task 8: Chuyến xe

**Files:**
- Create: `P/pages/TripDialog.tsx` (chuyển từ `TripFormPage.tsx`; đổi tên cả file test)
- Delete: `P/pages/TripFormPage.tsx`
- Modify: `P/pages/TripListPage.tsx`, `P/routes.tsx`, `P/trips/types.ts`, `P/pages/TripListPage.test.tsx`

**Interfaces:**
- Consumes: `START_AFTER_END` (plan backend, Task 5), `FormDialog`, `PageFrame`, `ScrollTable`.
- Produces: route `trips` có con `new` và `:tripId` dùng `TripDialog`; `TripListPage` gọi `<Outlet />`.

- [ ] **Step 1: Viết test**

```tsx
it('Thêm chuyến mở pop-up, Huỷ giữ nguyên bộ lọc')
// /provider/trips?from=2030-12-01&status=DRAFT → "Thêm chuyến" → dialog; "Huỷ" → URL trở lại đúng ?from=2030-12-01&status=DRAFT
it('dừng bán gửi SALE_CLOSED, mở bán lại gửi OPEN')   // test cũ, nút "Dừng bán chuyến …", trạng thái "Dừng bán"
it('đang chọn chuyến nháp rồi mở pop-up và huỷ thì vẫn còn chọn')
```

- [ ] **Step 2: Chạy** `npx vitest run src/areas/provider/pages/Trip` → FAIL.
- [ ] **Step 3: Viết mã** theo `15:9038`, `15:10466`. Bộ lọc, thông báo và hàng "Chọn tất cả…" nằm trong `toolbar`; phân trang nằm dưới bảng, ngoài vùng cuộn. `useTripActions` và mọi quy tắc hiện có giữ nguyên. `SALE_CLOSED` có nhãn "Dừng bán", nút của `ON_SALE` là "Dừng bán".
- [ ] **Step 4: Chạy lại lệnh ở Step 2** → PASS, kể cả toàn bộ test cũ của form chuyến.
- [ ] **Step 5: Commit** `feat(frontend): add and edit trips in a dialog over the list`.

### Task 9: Các trang Admin

**Files:**
- Create: `AD/taxi/FareRuleDialog.tsx`
- Modify: `AD/pages/{UserListPage,ProviderReviewListPage,DriverReviewListPage,TaxiFaresPage}.tsx`, `AD/pages/{UserDetailPage,ProviderReviewDetailPage,DriverReviewDetailPage}.tsx`, `AD/taxi/api.ts`, `AD/pages/TaxiFaresPage.test.tsx`

**Interfaces:**
- Produces: `useFareRules(types: TaxiVehicleType[])` gộp lịch sử giá của mọi loại xe thành `{ type: TaxiVehicleType; rule: FareRule }[]`, mới nhất trước, cùng ngày thì theo tên loại xe; `FareRuleDialog(props: { types: TaxiVehicleType[]; onClose: () => void })`.

- [ ] **Step 1: Viết test**

```tsx
it('bảng giá gộp hai loại xe, giá hiện hành ghi Đang áp dụng')
// Taxi 4 chỗ có phiên bản 1, 2 (hiện hành 2) → hàng phiên bản 2 "Đang áp dụng", phiên bản 1 "Đã thay thế"
it('form chỉ hiện sau khi bấm Thêm bảng giá mới')
it('thêm bảng giá mới gửi bốn giá trị số và cập nhật danh sách')  // test cũ, chọn loại xe trong pop-up; xong thì pop-up đóng
it('không tải được lịch sử của một loại xe thì báo lỗi và cho thử lại')
```

- [ ] **Step 2: Chạy** `npx vitest run src/areas/admin` → test mới FAIL.
- [ ] **Step 3: Viết mã** theo `15:2733`, `15:3644`, `15:4213`, `15:4988`, `15:5566`. Tìm kiếm và bộ lọc tài khoản, mục chuyển nhanh trạng thái nằm trong `toolbar`; "Xem thêm" là `footer` của bảng. Đổi trạng thái hoặc bộ lọc thì danh sách cuộn về đầu. Ba trang chi tiết dùng `PageFrame scroll`, không đổi chức năng.
- [ ] **Step 4: Chạy lại lệnh ở Step 2** → PASS.
- [ ] **Step 5: Commit** `feat(frontend): keep admin headers fixed and move the fare form to a dialog`.

### Task 10: Đăng nhập và đăng ký

**Files:**
- Create: `src/app/pages/AuthLayout.tsx`, `src/app/pages/AuthLayout.module.css`, `src/app/assets/login.jpg`
- Modify: `src/app/pages/{LoginPage,RegisterPage}.tsx`, `src/app/pages/RegisterPage.test.tsx`

**Interfaces:**
- Produces: `AuthLayout(props: { children: ReactNode })`.

- [ ] **Step 1: Tạo ảnh** (chạy ở thư mục gốc repo, bằng PowerShell):

```powershell
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force base-frontend/src/app/assets | Out-Null
$img = [System.Drawing.Image]::FromFile((Resolve-Path 'docs/assets/frontend/login_screen (2).png'))
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$quality = New-Object System.Drawing.Imaging.EncoderParameters 1
$quality.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 85L
$img.Save("$PWD/base-frontend/src/app/assets/login.jpg", $codec, $quality); $img.Dispose()
```

  Kết quả mong đợi: 1152×928, khoảng 114 KB.

- [ ] **Step 2: Viết test** `it('liên kết Đăng nhập giữ redirectTo')`: `/register?redirectTo=%2Fadmin%2Ftaxi-fares` → link "Đăng nhập" trỏ tới `/login?redirectTo=%2Fadmin%2Ftaxi-fares`. Chạy `npx vitest run src/app/pages` → FAIL.
- [ ] **Step 3: Viết mã** theo `18:15889`, `18:15919`. Ảnh `alt=""` (trang trí), `object-fit: cover`, canh giữa; form canh giữa theo chiều dọc và cuộn được khi màn hình thấp. Dưới 62em ẩn ảnh và đường ngăn. Logic hai form giữ nguyên.
- [ ] **Step 4: Chạy lại** `npx vitest run src/app` → PASS.
- [ ] **Step 5: Commit** `feat(frontend): split the sign-in pages with an illustration`.

### Task 11: Khách hàng tra chuyến xe

**Files:**
- Create: `C/assets/triangle-pattern-wide.png`, `C/pages/SearchResultsPage.module.css`
- Modify: `C/CustomerLayout.tsx`, `C/CustomerLayout.module.css`, `C/pages/{CustomerHomePage,SearchResultsPage}.tsx`, `C/trips/{SearchForm,TripFilterPanel,TripComparison}.tsx` và hai file CSS của chúng, `src/app/routes.test.tsx`, `src/app/pages/{LoginPage,RegisterPage}.test.tsx`

**Interfaces:**
- Consumes: theme `brand` (Task 1).

- [ ] **Step 1: Xuất pattern** từ Figma, node `18:15887`, PNG scale 2 → 2880×900, khoảng 250 KB.
- [ ] **Step 2: Sửa test:** ba chỗ tìm tiêu đề "Trang chủ" đổi thành "Tìm chuyến xe" (mục điều hướng vẫn là "Trang chủ"). Thêm vào `SearchResultsPage.test.tsx`: `it('bộ lọc và danh sách là hai vùng riêng')` → region "Sắp xếp và lọc" chứa ô "Sắp xếp"; region "Danh sách chuyến" chứa thẻ chuyến và có `tabIndex=0`. Chạy `npx vitest run src/areas/customer src/app` → FAIL.
- [ ] **Step 3: Viết nền** trong `CustomerLayout`: lớp cố định phía sau nội dung, gradient theo spec; pattern ở nửa dưới, `background-size: cover`, canh giữa. Áp dụng cho mọi trang của khách để không đổi nền khi chuyển trang.
- [ ] **Step 4: Viết trang tìm chuyến** theo `18:15963`: thẻ rộng 760px; điểm đi và điểm đến một hàng, ngày đi và số khách một hàng; dưới 48em xếp một cột.
- [ ] **Step 5: Viết trang kết quả** theo `18:16016`, `18:16704`, `18:17064`. Từ 62em: `CustomerLayout` bỏ giới hạn bề ngang khi `useMatch('/search')`, khối rộng `94.44vw`, cao `84.67dvh`; cột lọc 300px (tự cuộn khi quá nhiều nhà xe); số chuyến đứng yên, danh sách cuộn; thanh so sánh nằm dưới danh sách. Dưới 62em giữ bố cục hiện tại: nút "Bộ lọc" mở bảng lọc, thanh so sánh nằm trên thanh điều hướng dưới. Đổi mốc của `TripFilterPanel` từ 48em thành 62em ở **cả** `hiddenFrom` và CSS. Đổi bộ lọc thì danh sách cuộn về đầu.
- [ ] **Step 6: Chạy lại lệnh ở Step 2** → PASS.
- [ ] **Step 7: Commit** `feat(frontend): restyle trip search with a fixed filter column`.

### Task 12: Đối chiếu Figma và kiểm tra lại toàn bộ

**Files:**
- Modify: file nào lệch thiết kế; `base-frontend/README.md` (khung trang, bảng cuộn, pop-up: khi nào dùng cái nào)

- [ ] **Step 1: Chạy** `npm run verify` → xanh.
- [ ] **Step 2: Chạy stack local**, mở trình duyệt với tài khoản demo của Nhà xe, Admin và khách. Tạo dữ liệu đủ dài để danh sách phải cuộn.
- [ ] **Step 3: Đo ở 1440×900** trên mọi trang danh sách và trang kết quả:

| Kiểm tra | Mong đợi |
|---|---|
| Diện tích khối nội dung / vùng nền, sidebar mở và thu gọn | 0,80 ± 0,01 |
| Nền khối nội dung | trắng, alpha 0,7 |
| `document.scrollingElement.scrollHeight - clientHeight` | 0 |
| Cuộn danh sách tới cuối: vị trí tiêu đề, bộ lọc, tên cột | không đổi |

- [ ] **Step 4: Chụp từng màn hình** và so với khung Figma tương ứng trong spec; sửa chỗ lệch.
- [ ] **Step 5: Kiểm tra các cỡ khác:** 1366×640 (trang Chuyến xe vẫn thấy ít nhất hai hàng và cuộn được), 1920×1080 (pattern phủ hết phần xám ở trang khách), 768×1024, 375×812 (không cuộn ngang, menu và pop-up dùng được).
- [ ] **Step 6: Đi hết một luồng thật:** tạo điểm dừng có phường → tuyến → sơ đồ tự tạo 29 ghế, một ghế đổi tên → loại xe, xe → lịch lặp → mở bán → khách tìm thấy chuyến. Đổi tên ghế của sơ đồ đang bán phải bị từ chối.
- [ ] **Step 7: Chạy lại** `npm run verify`, rồi commit `docs(frontend): describe the page frame, scrolling tables and dialogs` cùng các chỉnh sửa còn lại.
