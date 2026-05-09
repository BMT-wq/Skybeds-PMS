# PHÂN TÍCH CHI TIẾT DỰ ÁN SKYBEDS PMS

Tài liệu này cung cấp cái nhìn tổng quan và phân tích chi tiết về 9 mô hình dữ liệu (models) cốt lõi của hệ thống Quản lý khách sạn Skybeds PMS.

---

## 1. Giới thiệu Tổng quan Dự án
**Skybeds PMS** là một hệ thống quản lý khách sạn (Property Management System) hiện đại, được xây dựng trên nền tảng:
- **Frontend:** Next.js (React), Tailwind CSS.
- **Backend:** Firebase Firestore (Cơ sở dữ liệu NoSQL thời gian thực).
- **Ngôn ngữ:** TypeScript (Đảm bảo an toàn kiểu dữ liệu).

Dự án được thiết kế để xử lý toàn bộ quy trình vận hành khách sạn từ đặt phòng, lễ tân, thu ngân đến báo cáo và dự báo.

---

## 2. Phân tích chi tiết 9 Models Cốt lõi

Dưới đây là 9 "Model" quan trọng nhất định nghĩa cách hệ thống hoạt động.

### 1. Model: Reservation (Đặt phòng)
- **Vị trí file:** `src/types/index.ts` (Interface `Reservation`)
- **Module:** Quản lý Đặt phòng & Lễ tân (`Reservations`, `Reception`)

| Dòng lệnh | Giải thích | Tại sao phải dùng? | Nếu không dùng thì sao? |
| :--- | :--- | :--- | :--- |
| `ma_booking: string` | Mã định danh duy nhất cho mỗi đơn đặt phòng. | Để tra cứu nhanh và liên kết với hóa đơn. | Khó khăn khi tìm kiếm và đối soát thanh toán. |
| `ho_ten_khach: string` | Tên khách hàng đại diện. | Biết ai là người sở hữu phòng. | Không biết ai đang ở trong khách sạn. |
| `ngay_den`, `ngay_di` | Khoảng thời gian lưu trú (YYYY-MM-DD). | Tính toán số đêm và kiểm tra phòng trống. | Không thể quản lý lịch trình và tính tiền. |
| `so_phong: string` | Số phòng được gán cho khách. | Liên kết booking với thực tế phòng vật lý. | Khách không có nơi ở, hệ thống không biết phòng nào bận. |
| `trang_thai_booking` | Trạng thái: `Confirmed`, `Checked-in`, `Completed`, `Canceled`. | Quản lý quy trình (Workflow) của khách. | Hệ thống không phân biệt được khách đã đến hay đã đi. |

---

### 2. Model: Room (Phòng)
- **Vị trí file:** `src/types/index.ts` (Interface `Room`)
- **Module:** Sơ đồ phòng & Quản lý Buồng phòng (`Reception`, `Housekeeping`)

| Dòng lệnh | Giải thích | Tại sao phải dùng? | Nếu không dùng thì sao? |
| :--- | :--- | :--- | :--- |
| `so_phong: string` | Số hiệu phòng (VD: 101, 405). | Nhận diện phòng cụ thể. | Không thể phân biệt các phòng với nhau. |
| `ma_loai_phong: string` | Liên kết với loại phòng (Single, Double...). | Xác định đặc tính và giá mặc định. | Không biết phòng đó có tiện nghi gì và giá bao nhiêu. |
| `trang_thai_vat_ly` | `Available`, `Occupied`, `Dirty`, `Cleaning`, `Maintenance`. | Kiểm soát tình trạng vệ sinh và sử dụng. | Có thể bán phòng bẩn hoặc phòng đang hỏng cho khách. |
| `gia_phong: string` | Giá tiền mỗi đêm (Decimal string). | Cơ sở để tính toán doanh thu. | Không thể báo giá chính xác cho khách. |

---

### 3. Model: RoomCategory (Loại phòng)
- **Vị trí file:** `src/types/index.ts` (Interface `RoomCategory`)
- **Module:** Quản lý Danh mục & Giá (`CategoryRates`)

| Dòng lệnh | Giải thích | Tại sao phải dùng? | Nếu không dùng thì sao? |
| :--- | :--- | :--- | :--- |
| `ma_loai_phong` | Mã loại (VD: SUP, DLX, STE). | Phân loại sản phẩm của khách sạn. | Khó quản lý kho phòng theo tiêu chuẩn. |
| `ten_loai_phong` | Tên hiển thị (VD: Superior, Deluxe). | Hiển thị thông tin thân thiện cho người dùng. | Người dùng chỉ thấy mã code khó hiểu. |
| `gia_mac_dinh` | Giá gốc của loại phòng này. | Tự động điền giá khi tạo booking mới. | Phải nhập giá thủ công mỗi lần, dễ sai sót. |

---

### 4. Model: Invoice (Hóa đơn)
- **Vị trí file:** `src/page-components/Cashier.tsx` (Interface `Invoice`)
- **Module:** Quản lý Thu ngân (`Cashier`)

| Dòng lệnh | Giải thích | Tại sao phải dùng? | Nếu không dùng thì sao? |
| :--- | :--- | :--- | :--- |
| `ma_hd: string` | Mã hóa đơn tài chính. | Phục vụ báo cáo thuế và đối soát kế toán. | Không có bằng chứng thanh toán hợp lệ. |
| `tien_phong`, `tien_dich_vu` | Chi tiết các khoản thu. | Minh bạch chi phí cho khách hàng. | Khách không biết mình trả tiền cho cái gì. |
| `tong_cong: number` | Tổng số tiền thực thu sau khi trừ cọc và giảm giá. | Con số quan trọng nhất để tính doanh thu. | Không biết khách sạn kiếm được bao nhiêu tiền. |
| `hinh_thuc_tt` | `Tiền mặt`, `Chuyển khoản`, `MoMo`... | Theo dõi dòng tiền chảy vào đâu. | Khó khăn khi kiểm tra quỹ và sao kê ngân hàng. |

---

### 5. Model: OccupancyForecast (Dự báo công suất)
- **Vị trí file:** `src/types/index.ts` (Interface `OccupancyForecast`)
- **Module:** Báo cáo Dự báo (`OccupancyForecast`)

| Dòng lệnh | Giải thích | Tại sao phải dùng? | Nếu không dùng thì sao? |
| :--- | :--- | :--- | :--- |
| `dp_xac_nhan` | Số phòng đã đặt chắc chắn (Confirmed). | Biết lượng phòng tối thiểu sẽ được sử dụng. | Không thể lên kế hoạch nhân sự và nhập hàng. |
| `cong_suat_du_bao` | Tỷ lệ (%) lấp đầy dự kiến. | Đánh giá hiệu quả kinh doanh sắp tới. | Không biết khi nào khách sạn vắng để chạy khuyến mãi. |
| `doanh_thu_du_bao` | Doanh thu dự kiến thu về. | Dự báo dòng tiền (Cash flow). | Không chủ động được tài chính trong tương lai. |

---

### 6. Model: ReportRecord (Bản ghi báo cáo)
- **Vị trí file:** `src/types/index.ts` (Interface `ReportRecord`)
- **Module:** Báo cáo & Phân tích (`Reports`)

| Dòng lệnh | Giải thích | Tại sao phải dùng? | Nếu không dùng thì sao? |
| :--- | :--- | :--- | :--- |
| `ky_bao_cao` | Thời gian báo cáo (VD: "2026-05"). | Phân đoạn dữ liệu để so sánh. | Số liệu bị trộn lẫn, không thấy được sự tăng trưởng. |
| `tong_doanh_thu` | Tổng tiền thu được trong kỳ. | Chỉ số sức khỏe tài chính hàng đầu. | Ban giám đốc không biết khách sạn có lãi hay lỗ. |
| `trang_thai` | `Đang xử lý`, `Đã hoàn thành`. | Đảm bảo tính nhất quán của dữ liệu chốt sổ. | Dữ liệu có thể bị thay đổi sau khi đã báo cáo. |

---

### 7. Model: NightAudit (Kiểm toán đêm)
- **Vị trí file:** `src/page-components/NightAudit.tsx` (Interface `NightAuditForm`)
- **Module:** Kiểm toán đêm (`NightAudit`)

| Dòng lệnh | Giải thích | Tại sao phải dùng? | Nếu không dùng thì sao? |
| :--- | :--- | :--- | :--- |
| `noShowCount` | Số lượng khách đặt nhưng không đến. | Đánh giá tỷ lệ mất mát doanh thu. | Không tối ưu được chính sách đặt cọc. |
| `revenue` (Daily) | Doanh thu thực tế trong ngày. | Đối soát với tiền mặt thực tế tại quầy. | Dễ xảy ra thất thoát tiền bạc mà không biết lý do. |
| `kiem_toan_vien` | Tên nhân viên thực hiện chốt sổ. | Quy trách nhiệm khi có sai lệch. | Không biết ai đã chốt số liệu sai. |

---

### 8. Model: HousekeepingTask (Nhiệm vụ buồng phòng)
- **Vị trí file:** `src/page-components/Housekeeping.tsx` (Interface `HousekeepingTask`)
- **Module:** Quản lý Buồng phòng (`Housekeeping`)

| Dòng lệnh | Giải thích | Tại sao phải dùng? | Nếu không dùng thì sao? |
| :--- | :--- | :--- | :--- |
| `task: string` | Loại công việc (Dọn phòng, Minibar...). | Hướng dẫn cụ thể cho nhân viên. | Nhân viên không biết phải làm gì khi vào phòng. |
| `assignedTo` | Nhân viên chịu trách nhiệm. | Phân chia khối lượng công việc công bằng. | Một người làm quá nhiều, một người không làm gì. |
| `priority` | Độ ưu tiên (Thường, Cao, Khẩn cấp). | Giải quyết các phòng cần gấp để đón khách mới. | Khách phải chờ lâu vì phòng chưa dọn xong. |

---

### 9. Model: User (Người dùng)
- **Vị trí file:** `src/page-components/AdminUsers.tsx` & `src/context/AuthContext.tsx`
- **Module:** Quản trị người dùng (`AdminUsers`)

| Dòng lệnh | Giải thích | Tại sao phải dùng? | Nếu không dùng thì sao? |
| :--- | :--- | :--- | :--- |
| `role: string` | Vai trò (Admin, Lễ tân, Thu ngân...). | Phân quyền tính năng (RBAC). | Nhân viên lễ tân có thể vào xóa báo cáo tài chính. |
| `email / password` | Thông tin đăng nhập. | Bảo mật hệ thống. | Ai cũng có thể vào xem dữ liệu khách hàng. |
| `department` | Phòng ban công tác. | Phân nhóm nhân viên. | Khó quản lý khi khách sạn có quy mô lớn. |

---

## 3. Những dòng lệnh quan trọng cần lưu ý

### A. Logic Atomic Transaction (Tính toàn vẹn dữ liệu)
Trong `src/services/receptionService.ts`, chúng ta sử dụng `writeBatch`.
```typescript
const batch = writeBatch(db);
// ... thêm reservation
// ... cập nhật trạng thái phòng thành 'Occupied'
await batch.commit();
```
- **Tại sao quan trọng:** Nó đảm bảo hoặc là cả hai hành động (tạo booking + đổi trạng thái phòng) đều thành công, hoặc cả hai đều thất bại. 
- **Nếu không dùng:** Có thể xảy ra trường hợp đã tạo booking thành công nhưng phòng vẫn báo "Trống", dẫn đến việc bán trùng phòng (Overbooking).

### B. Real-time Synchronization (Đồng bộ thời gian thực)
Sử dụng `onSnapshot` trong hầu hết các Page Components.
```typescript
const unsubscribe = onSnapshot(query, (snapshot) => {
  setData(snapshot.docs.map(...));
});
```
- **Tại sao quan trọng:** Khi nhân viên Lễ tân nhận phòng, nhân viên Buồng phòng sẽ thấy trạng thái phòng đổi sang "Dirty" ngay lập tức trên màn hình của họ mà không cần tải lại trang.
- **Nếu không dùng:** Dữ liệu bị cũ, các bộ phận phối hợp rời rạc, dễ sai sót thông tin.

### C. Financial Calculation (Tính toán tài chính)
Trong `src/page-components/Cashier.tsx`:
```typescript
const calculatedTotal = calculatedRoomPrice + phuThu - giamTru - tienCoc;
```
- **Tại sao quan trọng:** Đây là logic cốt lõi để thu tiền khách. Nó kết hợp tiền phòng, dịch vụ phát sinh và trừ đi các khoản đã trả trước hoặc giảm giá.
- **Nếu không dùng:** Nhân viên phải dùng máy tính cầm tay bên ngoài, cực kỳ dễ sai sót và không có lịch sử lưu lại.

---

## Kết luận
Hiểu rõ cấu trúc các Models này sẽ giúp bạn nắm bắt được 90% logic vận hành của toàn bộ mã nguồn Skybeds PMS.
