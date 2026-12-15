import { Timestamp } from 'firebase/firestore';

// --- Kiểu dữ liệu cho bản ghi Dự báo công suất lưu trên Firestore ---
export interface OccupancyForecast {
  id?: string;
  ma: string;
  ngay: Timestamp | string; // Timestamp khi lưu, string khi đọc (ISO/locale)
  dp_xac_nhan: number;      // Số phòng đặt xác nhận (confirmed)
  dp_tam_thoi: number;      // Số phòng đặt tạm thời (tentative)
  du_kien_den: number;      // Số khách dự kiến đến trong ngày
  du_kien_di: number;       // Số khách dự kiến trả phòng trong ngày
  cong_suat_du_bao: number; // Công suất dự báo (%)
  doanh_thu_du_bao: number; // Doanh thu dự báo (VNĐ)
  ghi_chu: string;
}

// --- Kiểu dữ liệu trả về từ forecastService.getForecastStats ---
export interface ForecastStats {
  dp_xac_nhan: number;
  dp_tam_thoi: number;
  du_kien_den: number;
  du_kien_di: number;
  cong_suat_du_bao: number;
  doanh_thu_du_bao: number;
}

// --- Kiểu dữ liệu cho state form trong OccupancyForecastPage ---
export interface ForecastFormState {
  startDate: string; // "YYYY-MM-DD"
  notes: string;
}

// --- Kiểu dữ liệu hiển thị trên bảng (sau khi xử lý từ Firestore doc) ---
export interface ForecastTableRow extends OccupancyForecast {
  displayId: string; // Mã hiển thị (ví dụ: FC001)
  dateStr: string;   // Ngày đã định dạng theo locale vi-VN
}

// --- Kiểu dữ liệu cho module Báo cáo & Phân tích ---
export interface DashboardStats {
  tong_doanh_thu: number;
  luot_khach: number;
  cong_suat_tb: number;
}

export interface ReportRecord {
  id?: string;
  ma_bc: string;
  loai: string;
  ky_bao_cao: string;
  tong_doanh_thu: number;
  cong_suat_tb: number;
  luot_khach: number;
  trang_thai: string;
  createdAt?: any;
}

// --- Kiểu dữ liệu cho module Đặt phòng (Reservations) ---
export interface Reservation {
  id?: string;
  ma_booking?: string;
  ho_ten_khach: string;
  so_dien_thoai: string;
  ngay_den: string; // YYYY-MM-DD
  ngay_di: string; // YYYY-MM-DD
  ma_loai_phong: string;
  so_phong: string;
  tong_tien: string; // string (Decimal)
  cccd?: string; // Bắt buộc khi nhận phòng
  tien_coc?: string; // string (Decimal)
  trang_thai_booking?: string;
  createdAt?: Timestamp | any;
  // Thông tin khách tự đặt qua Guest Portal
  email?: string;
  gio_den_du_kien?: string;
  ghi_chu?: string;
  dich_vu?: string[];
  hinh_thuc_tt?: string;
}

// --- Kiểu dữ liệu cho module Phòng (Rooms) ---
export interface Room {
  id?: string;
  so_phong: string;
  ma_loai_phong: string;
  gia_phong: string; // string (Decimal)
  trang_thai_vat_ly: string; // VD: 'Available'
}

export interface RoomCategory {
  ma_loai_phong: string;
  ten_loai_phong: string;
  gia_mac_dinh: string; // string (Decimal)
  mieu_ta?: string;
  // Cấu hình mở rộng của bảng giá (CategoryRates)
  weekendRate?: string; // string (Decimal)
  peakRate?: string;    // string (Decimal)
  maxOccupancy?: number;
  totalRooms?: number;
  status?: string;
  // Thông tin hiển thị trên Guest Portal (tương thích ngược, có thể thiếu)
  images?: string[];
  area_sqm?: number;
  bed_type?: string;
  view?: string;
  amenities?: string[];
}
