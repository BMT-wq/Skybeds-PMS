import {
  collection,
  getDocs,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { ForecastStats, OccupancyForecast, ForecastTableRow } from '@/types';

// Hằng số cấu hình — cập nhật theo số phòng thực tế của khách sạn
const TOTAL_ROOMS = 50;

// Trạng thái đặt phòng được coi là "tạm thời" (chưa xác nhận)
const TENTATIVE_STATUS = 'Chờ xử lý';

// Trạng thái đặt phòng đã bị hủy — bỏ qua khi tính toán
const CANCELLED_STATUS = 'Đã hủy';

/**
 * Tính toán các chỉ số dự báo công suất cho một ngày cụ thể.
 *
 * Lấy toàn bộ collection `reservations` rồi lọc phía client vì Firestore
 * không hỗ trợ compound range query trên 2 trường khác nhau trong 1 lần.
 *
 * @param selectedDate - Ngày cần tính dự báo, định dạng "YYYY-MM-DD"
 * @returns Promise<ForecastStats> - Các chỉ số đã tính toán
 */
export const getForecastStats = async (selectedDate: string): Promise<ForecastStats> => {
  try {
    const reservationsRef = collection(db, 'reservations');
    const snapshot = await getDocs(reservationsRef);

    let confirmedRooms = 0;    // dp_xac_nhan
    let tentativeRooms = 0;    // dp_tam_thoi
    let expectedArrivals = 0;  // du_kien_den
    let expectedDepartures = 0;// du_kien_di
    let forecastRevenue = 0;   // doanh_thu_du_bao
    let totalOccupied = 0;

    // Chuyển ngày chọn sang milliseconds một lần, tránh tính lại trong vòng lặp
    const selectedTimestamp = new Date(selectedDate).getTime();

    snapshot.forEach((docSnap) => {
      const data = docSnap.data();

      // Bỏ qua đơn đã hủy
      if (data.trang_thai === CANCELLED_STATUS) return;

      const checkInDate: string = data.ngay_den;   // "YYYY-MM-DD"
      const checkOutDate: string = data.ngay_di;   // "YYYY-MM-DD"

      if (!checkInDate || !checkOutDate) return; // Bỏ qua bản ghi thiếu dữ liệu

      const checkInTimestamp = new Date(checkInDate).getTime();
      const checkOutTimestamp = new Date(checkOutDate).getTime();

      // Đếm khách dự kiến đến
      if (checkInDate === selectedDate) {
        expectedArrivals++;
      }

      // Đếm khách dự kiến trả phòng
      if (checkOutDate === selectedDate) {
        expectedDepartures++;
      }

      // Kiểm tra phòng có khách trong đêm đã chọn:
      // điều kiện: ngay_den <= selectedDate < ngay_di
      const isOccupyingThatNight =
        checkInTimestamp <= selectedTimestamp && checkOutTimestamp > selectedTimestamp;

      if (isOccupyingThatNight) {
        totalOccupied++;

        // Phân loại xác nhận / tạm thời
        if (data.trang_thai === TENTATIVE_STATUS) {
          tentativeRooms++;
        } else {
          confirmedRooms++;
        }

        // Tính doanh thu trên mỗi đêm = tổng tiền / số đêm lưu trú
        const totalAmount = Number(data.tong_tien) || 0;
        const totalNights =
          Math.round((checkOutTimestamp - checkInTimestamp) / (1000 * 60 * 60 * 24)) || 1;
        forecastRevenue += totalAmount / totalNights;
      }
    });

    const occupancyRate =
      totalOccupied > 0 ? Math.round((totalOccupied / TOTAL_ROOMS) * 100) : 0;

    return {
      dp_xac_nhan: confirmedRooms,
      dp_tam_thoi: tentativeRooms,
      du_kien_den: expectedArrivals,
      du_kien_di: expectedDepartures,
      cong_suat_du_bao: occupancyRate,
      doanh_thu_du_bao: Math.round(forecastRevenue),
    };
  } catch (error) {
    console.error('[forecastService] Lỗi khi tính toán thông số dự báo:', error);
    // Trả về object rỗng an toàn để UI không bị crash
    return {
      dp_xac_nhan: 0,
      dp_tam_thoi: 0,
      du_kien_den: 0,
      du_kien_di: 0,
      cong_suat_du_bao: 0,
      doanh_thu_du_bao: 0,
    };
  }
};

/**
 * Thêm một bản ghi dự báo mới vào Firestore.
 *
 * @param record - Dữ liệu bản ghi (không có `id`, Firestore sẽ tự sinh)
 * @throws Error nếu ghi Firestore thất bại
 */
export const addForecastRecord = async (
  record: Omit<OccupancyForecast, 'id'>
): Promise<void> => {
  try {
    await addDoc(collection(db, 'occupancy_forecast'), record);
  } catch (error) {
    console.error('[forecastService] Lỗi khi lưu bản ghi dự báo:', error);
    throw error; // Re-throw để UI có thể hiển thị thông báo lỗi
  }
};

/**
 * Đăng ký lắng nghe realtime collection `occupancy_forecast`, sắp xếp theo ngày tăng dần.
 * Tự động chuyển đổi dữ liệu Firestore sang `ForecastTableRow` để sử dụng trực tiếp trong UI.
 *
 * @param onData   - Callback nhận danh sách bản ghi đã xử lý khi có cập nhật
 * @param onError  - Callback nhận lỗi nếu kết nối Firestore thất bại
 * @returns Unsubscribe — gọi hàm này trong useEffect cleanup để hủy lắng nghe
 */
export const subscribeForecastRecords = (
  onData: (rows: ForecastTableRow[]) => void,
  onError: (error: Error) => void
): Unsubscribe => {
  const forecastQuery = query(
    collection(db, 'occupancy_forecast'),
    orderBy('ngay', 'asc')
  );

  return onSnapshot(
    forecastQuery,
    (snapshot) => {
      const rows: ForecastTableRow[] = snapshot.docs.map((docSnap, index) => {
        const data = docSnap.data();

        // Chuẩn hóa trường ngày — hỗ trợ cả Firestore Timestamp lẫn string ISO
        let dateStr = '';
        const rawDate = data.ngay;
        if (rawDate instanceof Timestamp) {
          dateStr = rawDate.toDate().toLocaleDateString('vi-VN');
        } else if (typeof rawDate === 'string' && rawDate.length > 0) {
          const parsed = new Date(rawDate);
          if (!isNaN(parsed.getTime())) {
            dateStr = parsed.toLocaleDateString('vi-VN');
          } else {
            console.warn(`[forecastService] Không thể parse ngày: "${rawDate}"`);
          }
        }

        return {
          id: docSnap.id,
          displayId: data.ma || `FC${String(index + 1).padStart(3, '0')}`,
          dateStr,
          ma: data.ma ?? '',
          ngay: data.ngay,
          dp_xac_nhan: data.dp_xac_nhan ?? 0,
          dp_tam_thoi: data.dp_tam_thoi ?? 0,
          du_kien_den: data.du_kien_den ?? 0,
          du_kien_di: data.du_kien_di ?? 0,
          cong_suat_du_bao: data.cong_suat_du_bao ?? 0,
          doanh_thu_du_bao: data.doanh_thu_du_bao ?? 0,
          ghi_chu: data.ghi_chu ?? '',
        };
      });

      onData(rows);
    },
    (error) => {
      console.error('[forecastService] Lỗi realtime listener:', error);
      onError(error);
    }
  );
};
