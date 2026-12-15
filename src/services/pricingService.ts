import Decimal from 'decimal.js';
import { Reservation, Room, RoomCategory } from '@/types';

// Ngày lễ áp giá cao điểm (dd/m, không phân biệt năm)
export const HOLIDAYS = ['1/1', '14/2', '8/3', '30/4', '1/5', '2/9', '24/12', '31/12'];

// Hệ số giá mặc định khi hạng phòng chưa cấu hình giá riêng
export const WEEKEND_MULTIPLIER = 1.2; // cuối tuần +20%
export const PEAK_MULTIPLIER = 1.5;    // ngày lễ +50%

// Booking đã trả phòng/hủy thì không còn giữ phòng
const RELEASED_STATUSES = ['completed', 'đã hoàn thành', 'canceled', 'đã hủy', 'checked-out'];

// Ưu đãi thành viên đã đăng nhập
export const MEMBER_DISCOUNT = 0.05;

/** Giảm 5% cho thành viên; trả nguyên giá nếu không phải thành viên */
export const applyMemberDiscount = (amount: Decimal, isMember: boolean): Decimal =>
  isMember ? amount.times(1 - MEMBER_DISCOUNT) : amount;

export const isHoliday = (date: Date): boolean =>
  HOLIDAYS.includes(`${date.getDate()}/${date.getMonth() + 1}`);

// Khách sạn tính đêm thứ 6 và thứ 7 là cuối tuần (getDay: 5 = Thứ 6, 6 = Thứ 7)
export const isWeekendNight = (date: Date): boolean =>
  date.getDay() === 5 || date.getDay() === 6;

/** Giá 1 đêm theo ngày: lễ > cuối tuần > ngày thường */
export const getNightlyRate = (
  category: Pick<RoomCategory, 'gia_mac_dinh' | 'weekendRate' | 'peakRate'>,
  date: Date
): Decimal => {
  const base = new Decimal(category.gia_mac_dinh || 0);
  if (isHoliday(date)) return new Decimal(category.peakRate || base.times(PEAK_MULTIPLIER));
  if (isWeekendNight(date)) return new Decimal(category.weekendRate || base.times(WEEKEND_MULTIPLIER));
  return base;
};

/** Tổng tiền lưu trú (chưa gồm dịch vụ), tính theo từng đêm từ ngày đến tới trước ngày đi */
export const calculateStayTotal = (
  category: Pick<RoomCategory, 'gia_mac_dinh' | 'weekendRate' | 'peakRate'>,
  ngay_den: string,
  ngay_di: string
): Decimal => {
  let total = new Decimal(0);
  const current = new Date(ngay_den);
  const end = new Date(ngay_di);
  while (current < end) {
    total = total.plus(getNightlyRate(category, current));
    current.setDate(current.getDate() + 1);
  }
  return total;
};

/** Booking có chiếm phòng trong khoảng [start, end) hay không */
export const blocksRoom = (
  res: Reservation,
  start: number,
  end: number,
  ignoreReservationId?: string
): boolean => {
  if (ignoreReservationId && res.id === ignoreReservationId) return false;
  if (RELEASED_STATUSES.includes((res.trang_thai_booking || '').toLowerCase())) return false;
  const resStart = new Date(res.ngay_den).getTime();
  const resEnd = new Date(res.ngay_di).getTime();
  return resStart < end && resEnd > start;
};

/** Lọc phòng trống dùng chung cho Admin (BookingSearch) và Lễ tân (Reception) */
export const filterAvailableRooms = (
  rooms: Room[],
  reservations: Reservation[],
  ngay_den: string,
  ngay_di: string,
  options: { roomType?: string; ignoreReservationId?: string } = {}
): Room[] => {
  const start = new Date(ngay_den).getTime();
  const end = new Date(ngay_di).getTime();
  const blockedRooms = new Set(
    reservations
      .filter(res => blocksRoom(res, start, end, options.ignoreReservationId))
      .map(res => res.so_phong)
  );
  return rooms.filter(room =>
    (!options.roomType || room.ma_loai_phong === options.roomType) &&
    room.trang_thai_vat_ly === 'Available' &&
    !blockedRooms.has(room.so_phong)
  );
};
