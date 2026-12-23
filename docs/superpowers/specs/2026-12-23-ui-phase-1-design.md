# Giao diện Phase 1, lần 1: yêu cầu và thiết kế

Nguồn: yêu cầu của chủ dự án ngày 2026-12-23 và thiết kế Figma đã được duyệt cùng ngày. Khi yêu cầu và Figma khác nhau thì theo Figma, trừ các điểm ghi ở mục "Khác với Figma" của plan.

## 1. Yêu cầu gốc

### Backend (làm trước)

- Thêm input Phường/Xã.
- Thêm chức năng tạo sơ đồ riêng: số hàng, số cột, số ghế; hàng × cột ra tổng số ghế tối đa được nhập; kiểm tra khi số ghế vượt quá số trên.
- Thêm tính năng đổi tên ghế.
- Thêm kiểm tra và thông báo không được viết ngày bắt đầu sau ngày kết thúc trong tính năng lặp theo lịch khi tạo chuyến xe bằng role nhà cung cấp.

### Nhà xe

- **Tổng quan:** tên nhà xe, trạng thái hoạt động, tên người đại diện, các chuyến xe đang bán, dừng bán, số tuyến đường và số xe còn hoạt động. Tỉ lệ chuyến đang bán/dừng bán/nháp hiện theo sơ đồ donut.
- **Tuyến đường, Sơ đồ ghế, Hạng ghế & Loại xe:** hiển thị danh sách cùng nút thêm mới; danh sách trống thì báo "Không có" + chủ thể tính năng; form thêm chuyển vào nút thêm mới, hiện dạng pop-up.
  - Tuyến đường: thêm trường Phường/Xã, danh sách hiển thị đầy đủ địa chỉ.
  - Sơ đồ ghế: tạo sơ đồ riêng, điều chỉnh số ghế theo từng hàng và cột, đổi tên ghế.
  - Hạng ghế & Loại xe: tách thành hai danh sách hai bên màn hình, mỗi bên có nút thêm mới riêng.
- **Mọi danh sách:** tiêu đề, nút điều hướng nhanh/tìm kiếm nhanh và tên cột khoá, chỉ cuộn phần danh sách.

### Admin

- **Tổng quan:** số tài khoản đang hoạt động, số nhà xe đang hoạt động, số nhà xe chờ phê duyệt, số tài xế đang hoạt động. Tỉ lệ nhà xe đang hoạt động/chờ duyệt/dừng hoạt động theo sơ đồ donut.
- **Tài khoản, Duyệt nhà xe, Duyệt tài xế, Bảng giá taxi:** tiêu đề, tìm kiếm nhanh/mục chuyển nhanh và tên cột khoá, chỉ cuộn phần danh sách.
- **Bảng giá taxi:** form thêm thu gọn vào nút "Thêm bảng giá mới".

### Khung chung của Nhà xe và Admin

- Sidebar thu gọn vào được; chữ đỏ sẫm, nền trắng.
- Background gradient đỏ, tối dần từ góc trái trên xuống góc phải dưới.
- Nội dung nằm trong một khối trắng bo tròn 4 góc, che 80% background, opacity 70%.
- Pattern `triangle-pattern.svg`: ở background nằm góc phải dưới, đúng chiều, màu trắng, opacity 90%; ở sidebar nằm phía dưới, lật ngang, màu đỏ sẫm.
- Kế thừa UI hiện có và chỉnh sửa.

### Đăng nhập, đăng ký

- Tách hai bên: hình minh hoạ bên trái, form bên phải, ngăn bằng một đường thẳng đỏ tươi mảnh.
- Nền bên form: gradient trắng đến xám bạc từ trái qua phải.
- Nút "Đăng nhập" nền đỏ chữ trắng; "Chưa có tài khoản? Đăng ký" có chữ "Đăng ký" màu đỏ; form đăng ký ngược lại.

### Khách hàng tra chuyến xe

- Nền gradient trắng đến xám bạc từ trên xuống dưới; phần trắng vượt qua nửa hàng tam giác đầu tiên của pattern.
- Pattern trắng ở nửa dưới màn hình, cỡ nhỏ hơn, opacity 100%, phủ cả hai bên, tam giác ngẫu nhiên, không để trống phần xám.
- Nút "Tìm chuyến" màu đỏ.
- Trang kết quả: form sắp xếp và lọc ở cạnh trái, khoá cứng; chỉ cuộn danh sách chuyến. Cả hai nằm trong một khối trắng bo tròn, che 80% background, opacity 70%.

## 2. Thiết kế Figma

File: <https://www.figma.com/design/k3j9GCWcSuaN7gC2CIoizz/Untitled>. Khung hình 1440×900.

| Trang | Màn hình |
|---|---|
| Nhà xe `8:2` | Tổng quan `9:1038` (sidebar thu gọn `9:1231`) · Tuyến đường `9:1417`, trống `9:1618`, pop-up `9:1723` · Sơ đồ ghế `9:2079`, trống `9:2260`, pop-up từ mẫu `9:2366`, tự tạo `9:2598`, vượt số ghế `9:3050`, chi tiết `9:3478` · Hạng ghế & Loại xe `9:3691`, trống `9:3896`, pop-up `9:4026`/`9:4260` · Chuyến xe `15:9038`, trống `15:10295`, pop-up `15:10466` · Xe `16:10886`, trống `16:12023`, pop-up `16:12196` |
| Admin `13:1618` | Tổng quan `13:1777` · Tài khoản `15:2733` · Duyệt nhà xe `15:3396`, đã duyệt `15:3644` · Duyệt tài xế `15:3965`, đã duyệt `15:4213` · Bảng giá taxi `15:4988`, pop-up `15:5566` |
| Khách hàng & Đăng nhập `18:15871` | Đăng nhập `18:15889` · Đăng ký `18:15919` · Tìm chuyến `18:15963` · Kết quả `18:16016`, đang chọn so sánh `18:16704`, không có chuyến khớp `18:17064` |

## 3. Giá trị thiết kế

| Nhóm | Giá trị |
|---|---|
| Đỏ | sáng `#DB2B33`, chính `#B3141F`, đậm `#8B0F1A`, tối `#47060C`, nhạt `#FBE9EA` |
| Chữ, viền | chính `#241416`, phụ `#5E4A4D`, viền `#E3D3D5` |
| Donut | thứ tự: `#A8121C`, `#E08A00`, `#3B78B5` |
| Nền Nhà xe/Admin | `linear-gradient(to bottom right, #DB2B33, #47060C)` |
| Khối nội dung | rộng 92,54% × cao 86,44% vùng nền (= 80%), trắng 70%, bo 28px, lề trong 28px |
| Bảng, thẻ số liệu | trắng 86%, bo 14px; hàng tên cột 42px, hàng dữ liệu 56–68px |
| Sidebar | 260px, thu gọn 72px; mục đang chọn nền `#FBE9EA` |
| Pattern nền | rộng 66% vùng nền, sát góc phải dưới; pattern sidebar rộng 368px, sát góc trái dưới |
| Nền đăng nhập (trái → phải) | `#FFF` 0%, `#FBFBFC` 30%, `#F1F2F4` 55%, `#E2E3E6` 78%, `#CFD1D5` 100% |
| Đăng nhập | ảnh chiếm 52,8% bên trái, đường ngăn 3px `#DB2B33`, form rộng 400px |
| Nền khách hàng (trên → dưới) | `#FFF` tới 56,2%, `#F4F4F6` 68%, `#E2E3E6` 82%, `#CFD1D5` 100% |
| Form tìm chuyến | thẻ rộng 760px, hai hàng, mỗi hàng hai ô |
| Khối kết quả | rộng 94,44% × cao 84,67% màn hình (= 80%), trắng 70%, bo 28px, viền trắng, bóng nhẹ; cột lọc 300px |
