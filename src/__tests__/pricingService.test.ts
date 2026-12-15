import { describe, it, expect } from 'vitest';
import { applyMemberDiscount, calculateStayTotal, filterAvailableRooms, getNightlyRate, isHoliday } from '@/services/pricingService';
import Decimal from 'decimal.js';
import { mockRooms, mockReservations } from './fixtures';

const STD = { gia_mac_dinh: '1000000' };

describe('pricingService', () => {
  it('giá ngày thường, cuối tuần +20%, ngày lễ dùng peakRate', () => {
    const monday = new Date(2026, 11, 14);
    const friday = new Date(2026, 11, 18);
    const holiday = new Date(2026, 8, 2);

    expect(getNightlyRate(STD, monday).toString()).toBe('1000000');
    expect(getNightlyRate(STD, friday).toString()).toBe('1200000');
    expect(getNightlyRate(STD, holiday).toString()).toBe('1500000');
    expect(isHoliday(holiday)).toBe(true);
    expect(isHoliday(monday)).toBe(false);
  });

  it('giá cấu hình riêng được ưu tiên hơn hệ số mặc định', () => {
    const friday = new Date(2026, 11, 18);
    expect(getNightlyRate({ ...STD, weekendRate: '900000' }, friday).toString()).toBe('900000');
  });

  it('tổng tiền cộng theo từng đêm, không tính ngày đi', () => {
    // Thứ 6 18/12 và Thứ 7 19/12, trả phòng 20/12
    const total = calculateStayTotal(STD, '2026-12-18', '2026-12-20');
    expect(total.toString()).toBe('2400000');
  });

  it('giảm 5% cho thành viên, giữ nguyên với khách vãng lai', () => {
    expect(applyMemberDiscount(new Decimal(2_000_000), true).toString()).toBe('1900000');
    expect(applyMemberDiscount(new Decimal(2_000_000), false).toString()).toBe('2000000');
  });

  it('lọc phòng: chỉ Available và không trùng lịch booking còn hiệu lực', () => {
    const stay = { ngay_den: '2026-12-13', ngay_di: '2026-12-15' };
    const reservations = [
      { ...mockReservations[1], ...stay, so_phong: '102' }, // Đã xác nhận, giữ phòng 102
      { ...mockReservations[0], ...stay, so_phong: '201', trang_thai_booking: 'Checked-out' }, // đã trả phòng
    ];
    const result = filterAvailableRooms(mockRooms, reservations, '2026-12-13', '2026-12-15');
    const numbers = result.map(r => r.so_phong);
    expect(numbers).not.toContain('102'); // đang có booking hiệu lực
    expect(numbers).toContain('201');     // booking đã Checked-out không chặn
    expect(numbers).not.toContain('202'); // Dirty
  });

  it('bỏ qua booking đang sửa và lọc theo hạng phòng', () => {
    const booking = { ...mockReservations[1], ngay_den: '2026-12-13', ngay_di: '2026-12-15', so_phong: '102' };
    const result = filterAvailableRooms(mockRooms, [booking], '2026-12-13', '2026-12-15', {
      roomType: 'STD',
      ignoreReservationId: booking.id,
    });
    expect(result.map(r => r.so_phong)).toEqual(['102']);
  });
});
