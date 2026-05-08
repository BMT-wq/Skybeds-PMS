import { collection, getDocs, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { DashboardStats, ReportRecord } from '@/types';

// Giả định tổng số phòng là 50
const TOTAL_ROOMS = 50;

/**
 * Tính toán các chỉ số Dashboard (Thực tế)
 * 1. Tổng doanh thu: Lấy từ các hóa đơn 'Đã thanh toán' trong collection 'invoices'
 * 2. Tổng lượt khách: Đếm số lượng document trong collection 'reception'
 * 3. Công suất TB: Tính dựa trên số phòng đang được sử dụng (Đã nhận phòng) / Tổng số phòng
 */
export const getDashboardStats = async (): Promise<DashboardStats> => {
  try {
    let totalRevenue = 0;
    let totalGuests = 0;
    let occupiedRooms = 0;

    // Lấy doanh thu từ invoices
    const invoicesSnapshot = await getDocs(collection(db, 'invoices'));
    invoicesSnapshot.forEach(doc => {
      const data = doc.data();
      if (data.trang_thai === 'Đã thanh toán') {
        totalRevenue += Number(data.tong_cong) || 0;
      }
    });

    // Lấy lượt khách và công suất từ reservations (thay vì reception)
    const reservationsSnapshot = await getDocs(collection(db, 'reservations'));
    totalGuests = reservationsSnapshot.size; // Đếm số document theo yêu cầu

    reservationsSnapshot.forEach(doc => {
      const data = doc.data();
      if (data.trang_thai === 'Đã nhận phòng' || data.trang_thai_booking === 'Checked-in') {
        occupiedRooms++;
      }
    });

    const averageOccupancy = Math.round((occupiedRooms / TOTAL_ROOMS) * 100);

    return {
      tong_doanh_thu: totalRevenue,
      luot_khach: totalGuests,
      cong_suat_tb: averageOccupancy
    };
  } catch (error) {
    console.error('Lỗi khi fetch dữ liệu báo cáo:', error);
    throw error;
  }
};

/**
 * Thêm một bản ghi báo cáo mới vào Firestore
 */
export const addReportRecord = async (
  stats: DashboardStats, 
  loai: string, 
  kyBaoCao: string
): Promise<void> => {
  try {
    const randomId = `REP${Date.now().toString().slice(-6)}`;
    
    const newRecord: ReportRecord = {
      ma_bc: randomId,
      loai: loai,
      ky_bao_cao: kyBaoCao,
      tong_doanh_thu: stats.tong_doanh_thu,
      cong_suat_tb: stats.cong_suat_tb,
      luot_khach: stats.luot_khach,
      trang_thai: 'Đã hoàn thành',
      createdAt: Timestamp.now()
    };

    await addDoc(collection(db, 'reports'), newRecord);
  } catch (error) {
    console.error('Lỗi khi tạo báo cáo:', error);
    throw error;
  }
};
