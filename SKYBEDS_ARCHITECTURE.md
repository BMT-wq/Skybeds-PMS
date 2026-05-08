# SKYBEDS PMS - TECHNICAL ARCHITECTURE DOCUMENT
*Version: 1.0 | Role: Senior Technical Lead & Technical Writer*

---

## TABLE OF CONTENTS
1. [PHẦN 1: PHÂN TÍCH TỔNG QUAN TOÀN BỘ HỆ THỐNG (SYSTEM OVERVIEW)](#phần-1-phân-tích-tổng-quan-toàn-bộ-hệ-thống-system-overview)
    - [1.1 Kiến trúc tổng thể & Tech Stack](#11-kiến-trúc-tổng-thể--tech-stack)
    - [1.2 Kiến trúc Dữ liệu (Unified Model)](#12-kiến-trúc-dữ-liệu-unified-model)
    - [1.3 Tóm tắt 9 Module Vận hành](#13-tóm-tắt-9-module-vận-hành)
2. [PHẦN 2: PHÂN TÍCH CÁC DÒNG CODE VÀ LOGIC QUAN TRỌNG NHẤT (CORE LOGIC EXPLANATION)](#phần-2-phân-tích-các-dòng-code-và-logic-quan-trọng-nhất-core-logic-explanation)
    - [2.1 Atomic Update với Firebase writeBatch](#21-atomic-update-với-firebase-writebatch)
    - [2.2 Real-time Data Fetching (onSnapshot)](#22-real-time-data-fetching-onsnapshot)
    - [2.3 Cơ chế Phân quyền (RBAC)](#23-cơ-chế-phân-quyền-rbac)
    - [2.4 Thuật toán xử lý mảng & thời gian](#24-thuật-toán-xử-lý-mảng--thời-gian)
    - [2.5 Xử lý UI/UX Tiền tệ](#25-xử-lý-uiux-tiền-tệ)

---

## PHẦN 1: PHÂN TÍCH TỔNG QUAN TOÀN BỘ HỆ THỐNG (SYSTEM OVERVIEW)

### 1.1 Kiến trúc tổng thể & Tech Stack
Hệ thống **Skybeds PMS** được xây dựng dựa trên kiến trúc Modern Web, ưu tiên tốc độ phản hồi, khả năng mở rộng và trải nghiệm người dùng cao cấp:
- **Framework**: **Next.js (App Router)** cung cấp khả năng tối ưu hóa SEO, Server-side Rendering (SSR) cho các trang quản trị và Client-side Interactivity mượt mà.
- **Styling**: **Tailwind CSS** kết hợp với kiến trúc **Mobile-First**, đảm bảo giao diện thích ứng hoàn hảo trên mọi thiết bị (Responsive).
- **Backend-as-a-Service**: **Firebase** là "xương sống" của hệ thống:
    - **Firestore**: Cơ sở dữ liệu NoSQL Real-time.
    - **Authentication**: Quản lý tài khoản và bảo mật.
    - **Hosting**: Triển khai hạ tầng tốc độ cao.

### 1.2 Kiến trúc Dữ liệu (Unified Model)
Hệ thống áp dụng mô hình **Unified Model**, trong đó collection `reservations` đóng vai trò là "Single Source of Truth". 
- **Centralized Data**: Mọi thông tin từ tên khách, số phòng, giá tiền đến trạng thái thanh toán đều nằm trong `reservations`.
- **Cross-module Synchronization**: Các module (Lễ tân, Thu ngân, Buồng phòng) không sở hữu dữ liệu riêng biệt mà chỉ lọc và cập nhật `reservations` dựa trên trạng thái (`Confirmed`, `Checked-in`, `Completed`, `Cancelled`).
- **Lợi ích**: Tránh phân mảnh dữ liệu, giảm thiểu sai lệch thông tin khi dữ liệu được cập nhật từ nhiều phòng ban khác nhau.

### 1.3 Tóm tắt 9 Module Vận hành
| Module | Chức năng chính | Luồng dữ liệu |
| :--- | :--- | :--- |
| **1. Đặt phòng** | Tìm kiếm, lọc và quản lý danh sách đặt phòng. | Truy vấn trực tiếp từ `reservations` với đa điều kiện. |
| **2. Lễ tân** | Xử lý Check-in/Check-out, bản đồ phòng (Room Map) trực quan. | Chuyển trạng thái `reservations` và cập nhật `rooms`. |
| **3. Thu ngân** | Tính tiền, xử lý phụ thu/giảm trừ, xuất hóa đơn QR. | Tổng hợp dữ liệu từ `reservations` -> Tạo `invoices`. |
| **4. Buồng phòng** | Quản lý trạng thái vật lý của phòng (Dirty/Clean), phân công. | Đồng bộ hóa trạng thái giữa `rooms` và `housekeeping_tasks`. |
| **5. Kế toán đêm** | Chốt sổ doanh thu ngày, thống kê công suất phòng thực tế. | Tổng kết từ `reservations` & `invoices` trong ngày hiện tại. |
| **6. Dự báo công suất** | Dự đoán công suất phòng và doanh thu trong 7-30 ngày tới. | Thuật toán tổng hợp từ `reservations` tương lai. |
| **7. Báo cáo phân tích** | Biểu đồ doanh thu, báo cáo Snapshot chi tiết. | Tổng hợp dữ liệu lịch sử từ `reports` và `invoices`. |
| **8. Danh mục & Giá** | Cấu hình hạng phòng (STD, DLX...) và bảng giá động. | Lưu trữ tại `room_categories`, làm cơ sở tính tiền. |
| **9. Quản trị phân quyền**| Quản lý nhân sự và quyền truy cập (RBAC). | Kiểm tra `user.role` để điều phối Layout & UI. |

---

## PHẦN 2: PHÂN TÍCH CÁC DÒNG CODE VÀ LOGIC QUAN TRỌNG NHẤT (CORE LOGIC EXPLANATION)

### 2.1 Atomic Update với Firebase writeBatch
Trong module **Thu ngân (Cashier)**, khi thực hiện Check-out, hệ thống cần thực hiện đồng thời 3 hành động: Tạo hóa đơn, đổi trạng thái booking và đổi trạng thái phòng. Để đảm bảo tính toàn vẹn (ACID), chúng ta sử dụng `writeBatch`.

```typescript
// Trích dẫn từ src/page-components/Cashier.tsx
const handleSubmit = async (e: React.FormEvent) => {
  const batch = writeBatch(db);

  // 1. Tạo Invoice
  const invoiceRef = doc(collection(db, "invoices"));
  batch.set(invoiceRef, invoicePayload);

  // 2. Cập nhật Reservation -> Completed
  const resRef = doc(db, "reservations", booking.id);
  batch.update(resRef, { trang_thai_booking: 'Completed' });

  // 3. Cập nhật Room -> Dirty (Cần dọn dẹp sau khi khách đi)
  const roomRef = doc(db, "rooms", room.id);
  batch.update(roomRef, { trang_thai_vat_ly: 'Dirty' });

  await batch.commit(); // Đảm bảo cả 3 hành động cùng thành công hoặc cùng thất bại
};
```

### 2.2 Real-time Data Fetching (onSnapshot)
Để đảm bảo nhân viên Buồng phòng hoặc Dashboard luôn thấy dữ liệu mới nhất mà không cần tải lại trang, hệ thống sử dụng cơ chế **WebSocket-based listeners** của Firebase.

```typescript
// Trích dẫn từ src/page-components/Housekeeping.tsx
useEffect(() => {
  const q = query(collection(db, 'housekeeping_tasks'), orderBy('createdAt', 'desc'));
  const unsubscribe = onSnapshot(q, (snapshot) => {
    const tasks = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    setTasks(tasks); // UI tự động cập nhật ngay khi database thay đổi
  });
  return () => unsubscribe(); // Cleanup để tránh rò rỉ bộ nhớ
}, []);
```

### 2.3 Cơ chế Phân quyền (RBAC)
Hệ thống bảo mật giao diện dựa trên vai trò của người dùng. Việc lọc Menu Sidebar được thực hiện thông qua kiểm tra mảng `roles` của từng item.

```typescript
// Trích dẫn từ src/components/layout/Sidebar.tsx
{menuItems.map((item) => {
  const userRole = user?.role || 'Admin';
  // Kiểm tra xem vai trò hiện tại có nằm trong danh sách cho phép của menu item không
  if (!item.roles.includes(userRole) && userRole !== 'Admin') {
    return null; // Ẩn hoàn toàn menu nếu không có quyền
  }
  return <Link key={item.path} ... >{item.label}</Link>;
})}
```

### 2.4 Thuật toán xử lý mảng & thời gian
Trong module **Kiểm toán đêm (Night Audit)**, thuật toán tính toán công suất phòng thực tế dựa trên việc đối soát giữa tổng số phòng và số phòng đang có trạng thái `Checked-in`.

```typescript
// Trích dẫn từ src/page-components/NightAudit.tsx
const handleOpenCreate = async () => {
  // 1. Lấy tổng số phòng vật lý
  const roomsSnap = await getDocs(collection(db, 'rooms'));
  const totalRooms = roomsSnap.size;

  // 2. Lọc các booking đang lưu trú tại khách sạn
  const resSnap = await getDocs(collection(db, 'reservations'));
  let occupied = 0;
  resSnap.forEach(doc => {
    if (doc.data().trang_thai_booking === 'Checked-in') occupied++;
  });

  // Thuật toán: Occupancy Rate = (Occupied / Total) * 100
  const occupancyRate = (occupied / totalRooms) * 100;
};
```

### 2.5 Xử lý UI/UX Tiền tệ
Để tối ưu trải nghiệm nhập liệu, hệ thống sử dụng **Currency Masking** realtime. Dữ liệu hiển thị luôn có dấu phẩy hàng ngàn, nhưng dữ liệu lưu xuống Database luôn được đưa về dạng số nguyên (String/Number) nguyên bản.

```typescript
// Trích dẫn từ src/page-components/CategoryRates.tsx
const handleCurrencyChange = (e: React.ChangeEvent<HTMLInputElement>, fieldName: string) => {
  const value = e.target.value;
  const numericValue = value.replace(/\D/g, ''); // Xóa toàn bộ ký tự không phải số
  const formattedValue = numericValue ? parseInt(numericValue, 10).toLocaleString('en-US') : '';
  setForm(prev => ({ ...prev, [fieldName]: formattedValue })); // Hiển thị: 1,000,000
};

// Khi lưu (Submit):
const cleanBaseRate = form.baseRate.replace(/,/g, ''); // Chuyển về: 1000000 để tính toán
```

---
**SKYBEDS ARCHITECTURE DOCUMENT**  
*Tài liệu này được biên soạn cho đội ngũ kỹ thuật Skybeds PMS. Mọi thắc mắc vui lòng liên hệ Senior Tech Lead.*
