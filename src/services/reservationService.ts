import { collection, addDoc, getDocs, query, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Reservation } from '@/types';

/**
 * Kiểm tra phòng trống:
 * Phòng chỉ trống nếu không bị trùng lịch bởi các booking không phải 'Canceled'
 * 
 * @param so_phong Số phòng cần kiểm tra
 * @param ngay_den Ngày đến (YYYY-MM-DD)
 * @param ngay_di Ngày đi (YYYY-MM-DD)
 * @returns boolean - true nếu phòng trống, false nếu đã bị đặt
 */
export const checkRoomAvailability = async (so_phong: string, ngay_den: string, ngay_di: string): Promise<boolean> => {
  const q = query(collection(db, 'reservations'));
  const snapshot = await getDocs(q);
  
  const start = new Date(ngay_den).getTime();
  const end = new Date(ngay_di).getTime();
  
  for (const docSnap of snapshot.docs) {
    const data = docSnap.data() as Reservation;
    
    // Bỏ qua các booking đã hủy (Canceled)
    if (data.trang_thai_booking === 'Canceled') continue;
    
    // Bỏ qua nếu khác số phòng
    if (data.so_phong !== so_phong) continue;
    
    // Kiểm tra trùng lặp thời gian
    // Điều kiện trùng: (Start A < End B) và (End A > Start B)
    const resStart = new Date(data.ngay_den).getTime();
    const resEnd = new Date(data.ngay_di).getTime();
    
    if (start < resEnd && end > resStart) {
      return false; // Trùng lịch -> Phòng không hợp lệ
    }
  }
  
  return true; // Không có trùng lặp -> Hợp lệ
};

/**
 * Lưu thông tin Đặt phòng vào Firebase cho module Reservations
 * Tuân thủ nghiêm ngặt Unified Reservation Model
 * 
 * Fields thống nhất: ho_ten_khach, ma_booking, ma_loai_phong, trang_thai_booking
 * 
 * @param reservation Dữ liệu đặt phòng
 */
export const saveReservation = async (reservation: Reservation): Promise<void> => {
  // 1. Kiểm tra phòng trống trước khi lưu
  const isAvailable = await checkRoomAvailability(reservation.so_phong, reservation.ngay_den, reservation.ngay_di);
  
  if (!isAvailable) {
    throw new Error('Overbooking: Phòng đã được đặt trong khoảng thời gian này. Vui lòng kiểm tra lại!');
  }

  // 2. Logic Tiền tệ (Decimal): Bắt buộc lưu trường tong_tien dưới dạng String
  const tongTienString = typeof reservation.tong_tien === 'string' ? reservation.tong_tien : String(reservation.tong_tien);
  const tienCocString = typeof reservation.tien_coc === 'string' ? reservation.tien_coc : String(reservation.tien_coc || '0');

  // 3. Chuẩn bị payload lưu vào database (Unified Schema)
  const payload: Reservation = {
    ...reservation,
    tong_tien: tongTienString,
    tien_coc: tienCocString,
    trang_thai_booking: reservation.trang_thai_booking || 'Đã xác nhận',
    ma_booking: reservation.ma_booking || `BK-${Math.floor(1000 + Math.random() * 9000)}`,
    createdAt: Timestamp.now()
  };

  // 4. Lưu vào collection reservations
  await addDoc(collection(db, 'reservations'), payload);
};
