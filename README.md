# Skybeds Hotel Management System (PMS)

Hệ thống quản lý khách sạn toàn diện (Property Management System) được xây dựng dựa trên kiến trúc hiện đại, tập trung vào trải nghiệm người dùng (UX/UI) và khả năng đồng bộ dữ liệu thời gian thực.

## 🚀 Công nghệ sử dụng
- **Framework:** Next.js 14 (App Router)
- **Ngôn ngữ:** TypeScript
- **Giao diện (UI):** React, Tailwind CSS, Lucide Icons
- **Cơ sở dữ liệu & Backend:** Firebase Firestore (Real-time Database)
- **Thanh toán:** Tích hợp VietQR (API tạo mã QR động) và quét mã MoMo tĩnh.

---

## ⚙️ Luồng xử lý dữ liệu lõi (Data Flow)

Hệ thống xoay quanh 1 quy trình khép kín: **Khách đặt phòng -> Nhận phòng -> Trả phòng -> Báo cáo thống kê.**

### 1. Đặt phòng & Lễ tân (Reservations & Reception)
- **Collection chính:** `reservations`
- **Luồng hoạt động:** 
  - Khách hàng (hoặc Lễ tân) tạo mới một Booking.
  - Trạng thái khởi tạo: `Pending` hoặc `Đã xác nhận`.
  - Đến ngày Check-in, Lễ tân chuyển trạng thái thành `Checked-in`. 
  - Khi phòng chuyển sang `Checked-in`, hệ thống tự động đánh dấu phòng đó trên Sơ đồ phòng (Room Map) là đang có khách.
  - *Lưu ý kỹ thuật:* Dữ liệu của hệ thống Đặt phòng và Lễ tân đã được đồng bộ hóa để cùng đọc/ghi vào bảng `reservations` (hợp nhất schema).

### 2. Thu ngân (Cashier)
- **Collection liên quan:** `reservations`, `invoices`, `rooms`
- **Luồng hoạt động:**
  - Chức năng **Trả phòng & Xuất hóa đơn** (Check-out) chỉ hiển thị các phòng đang ở trạng thái `Checked-in`.
  - Thu ngân có thể thêm phụ thu, giảm trừ.
  - **Thanh toán QR:** Nếu chọn "Chuyển khoản ngân hàng", hệ thống gọi API VietQR sinh mã QR động chứa sẵn (STK, Số tiền tổng, Nội dung). Nếu chọn "MoMo", hiển thị QR MoMo.
  - **Khi xác nhận thanh toán (Atomic WriteBatch):**
    1. Tạo 1 bản ghi mới vào collection `invoices` (trạng thái: Đã thanh toán).
    2. Đổi trạng thái trong `reservations` thành `Completed` (hoặc Checked-out).
    3. Đổi trạng thái vật lý của phòng trong `rooms` thành `Dirty` (Chưa dọn).

### 3. Buồng phòng (Housekeeping)
- **Collection chính:** `housekeeping_tasks`
- **Luồng hoạt động:**
  - Quản lý các công việc dọn dẹp, sửa chữa.
  - Trạng thái công việc: `Chờ xử lý` -> `Đang dọn` -> `Hoàn thành`.

### 4. Báo cáo & Phân tích (Reports & Dashboard)
- Hệ thống tự động tính toán Real-time (Thời gian thực) dựa trên các collection:
  - **Doanh thu:** Query tổng tiền từ `invoices` (theo ngày/tháng).
  - **Lượt khách:** Đếm số lượng document từ `reservations` có trạng thái hợp lệ.
  - **Công suất phòng:** `(Số phòng đang phục vụ / Tổng số phòng) * 100`.

### 5. Chat Nội Bộ (Internal Chat)
- **Collection chính:** `internal_chats`
- **Luồng hoạt động:**
  - Widget nổi (Floating Component) xuất hiện trên mọi trang (thông qua `MainLayout`).
  - Gửi và nhận tin nhắn theo thời gian thực (onSnapshot).
  - Phân biệt tin nhắn của bản thân (màu xanh) và người khác (màu trắng).
  - Có hiển thị badge số lượng tin nhắn chưa đọc (Unread Count).

### 6. Công cụ Test Dữ liệu (Seed Data)
- **Đường dẫn:** `http://localhost:3000/seed`
- **Mục đích:** Chỉ dùng cho môi trường phát triển (Dev).
- **Hoạt động:** Nút "Tạo 500 dữ liệu mẫu" sẽ giả lập 500 bản ghi cực kỳ logic theo ngày tháng hiện tại (Ngày quá khứ = Checked-out, Hôm nay = Checked-in, Tương lai = Pending). Đồng thời tự sinh hóa đơn và nhiệm vụ dọn phòng.

---

## 🗄️ Cấu trúc Schema Firestore (Database)

Dưới đây là các trường quan trọng (Fields) cần tuân thủ để tránh lỗi bất đồng bộ:

#### `reservations`
- `ma_booking` (string): Mã đặt phòng (VD: BK-12345)
- `ho_ten_khach` (string)
- `so_phong` (string)
- `ngay_den` (YYYY-MM-DD)
- `ngay_di` (YYYY-MM-DD)
- `tong_tien` (string)
- `tien_coc` (string)
- `trang_thai_booking` (string): "Đã xác nhận", "Pending", "Checked-in", "Checked-out", "Completed", "Canceled"

#### `invoices`
- `ma_hoa_don` (string): (VD: HD-1234)
- `ma_booking` (string): Khóa ngoại liên kết với reservations
- `ho_ten_khach` (string)
- `tong_cong` (number/string): Tổng tiền thu thực tế
- `phu_thu` / `tien_dich_vu` (number)
- `giam_gia` / `giam_tru` (number)
- `phuong_thuc` / `hinh_thuc_tt` (string): "Tiền mặt", "Chuyển khoản", "MoMo"...
- `trang_thai` (string): "Đã thanh toán"
- `createdAt` (Timestamp)

#### `internal_chats`
- `sender_id` (string)
- `sender_name` (string)
- `sender_role` (string)
- `content` (string)
- `createdAt` (Timestamp)

---

## 🛠 Hướng dẫn chạy dự án

1. **Cài đặt thư viện:**
   ```bash
   npm install
   ```

2. **Chạy môi trường phát triển (Dev Server):**
   ```bash
   npm run dev
   ```
   *Truy cập: http://localhost:3000*

3. **Sinh dữ liệu mẫu:**
   Mở trình duyệt vào `http://localhost:3000/seed` và bấm tạo dữ liệu. (Quá trình sử dụng Firebase writeBatch nên mất khoảng 3-5 giây để đẩy 500 bản ghi).

---
*Tài liệu được tạo tự động để team dễ dàng maintain và scale tính năng.*
