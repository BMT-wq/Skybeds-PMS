// src/__tests__/fixtures.ts
// ─────────────────────────────────────────────────────────────────────────────
// Fixture dữ liệu giả lập dùng chung cho toàn bộ test suite
// ─────────────────────────────────────────────────────────────────────────────
import { Reservation, Room } from '@/types';

/** Ngày hôm nay dạng YYYY-MM-DD */
export const TODAY = new Date().toISOString().split('T')[0];

/** Ngày mai dạng YYYY-MM-DD */
export const TOMORROW = new Date(Date.now() + 86_400_000).toISOString().split('T')[0];

// ---------------------------------------------------------------------------
// Bộ Reservation giả lập
// ---------------------------------------------------------------------------
export const mockReservations: Reservation[] = [
  {
    // Khách Walk-in đã Check-in (không phải "Đã xác nhận") → KHÔNG xuất hiện trong drawer
    id: 'res-walkin-001',
    ma_booking: 'WI-1001',
    ho_ten_khach: 'Trần Thị B',
    so_dien_thoai: '0912000001',
    cccd: '001122334455',
    ngay_den: TODAY,
    ngay_di: TOMORROW,
    ma_loai_phong: 'STD',
    so_phong: '101',
    tong_tien: '500000',
    tien_coc: '200000',
    trang_thai_booking: 'Checked-in',
  },
  {
    // Khách Pre-booked đến HÔM NAY, đã có số phòng → xuất hiện trong drawer với badge xanh
    id: 'res-prebooked-002',
    ma_booking: 'BK-2002',
    ho_ten_khach: 'Nguyễn Văn A',
    so_dien_thoai: '0911999888',
    cccd: '',
    ngay_den: TODAY,
    ngay_di: TOMORROW,
    ma_loai_phong: 'DLX',
    so_phong: '201',
    tong_tien: '1200000',
    tien_coc: '0',
    trang_thai_booking: 'Đã xác nhận',
  },
  {
    // Khách Pre-booked đến HÔM NAY, CHƯA có số phòng → xuất hiện trong drawer với badge vàng
    id: 'res-prebooked-003',
    ma_booking: 'BK-3003',
    ho_ten_khach: 'Lê Thị C',
    so_dien_thoai: '0900111222',
    cccd: '',
    ngay_den: TODAY,
    ngay_di: TOMORROW,
    ma_loai_phong: 'STD',
    so_phong: '',           // Chưa xếp phòng
    tong_tien: '800000',
    tien_coc: '0',
    trang_thai_booking: 'Đã xác nhận',
  },
];

// ---------------------------------------------------------------------------
// Bộ Room giả lập
// ---------------------------------------------------------------------------
export const mockRooms: Room[] = [
  { so_phong: '101', ma_loai_phong: 'STD', gia_phong: '500000', trang_thai_vat_ly: 'Occupied' },
  { so_phong: '102', ma_loai_phong: 'STD', gia_phong: '500000', trang_thai_vat_ly: 'Available' },
  { so_phong: '201', ma_loai_phong: 'DLX', gia_phong: '1200000', trang_thai_vat_ly: 'Available' },
  { so_phong: '202', ma_loai_phong: 'DLX', gia_phong: '1200000', trang_thai_vat_ly: 'Dirty' },
];

/** Chỉ những phòng Available */
export const availableRooms = mockRooms.filter(r => r.trang_thai_vat_ly === 'Available');
