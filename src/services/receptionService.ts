import { collection, doc, getDocs, query, Timestamp, writeBatch, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Reservation, Room } from '@/types';

/**
 * Lấy tất cả danh sách phòng (phục vụ vẽ RoomGrid)
 */
export const getAllRooms = async (): Promise<Room[]> => {
  const q = query(collection(db, 'rooms'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Room));
};

/**
 * Lấy danh sách các phòng trống trong khoảng thời gian cho trước
 */
export const getAvailableRooms = async (ngay_den: string, ngay_di: string): Promise<Room[]> => {
  // 1. Lấy tất cả phòng
  const rooms = await getAllRooms();
  
  if (!ngay_den || !ngay_di) return rooms; // Trả về tất cả nếu chưa chọn ngày

  // 2. Lấy tất cả các booking không phải Canceled
  const q = query(collection(db, 'reservations'), where('trang_thai_booking', '!=', 'Canceled'));
  const snapshot = await getDocs(q);
  const reservations = snapshot.docs.map(doc => doc.data() as Reservation);

  const start = new Date(ngay_den).getTime();
  const end = new Date(ngay_di).getTime();

  // 3. Lọc ra các phòng trống (Kết hợp trạng thái vật lý + lịch booking)
  const availableRooms = rooms.filter(room => {
    // FIX BUG #1: Chỉ cho phép phòng có trạng thái vật lý = 'Available'
    // Phòng Occupied, Dirty, Cleaning, Maintenance... đều bị loại
    if (room.trang_thai_vat_ly !== 'Available') return false;

    // Kiểm tra trùng lịch booking
    const isConflict = reservations.some(res => {
      if (res.so_phong !== room.so_phong) return false;
      
      // FIX: Bỏ qua các booking đã Hoàn tất hoặc đã Hủy (Hỗ trợ cả Anh/Việt)
      const status = (res.trang_thai_booking || '').toLowerCase();
      if (['completed', 'đã hoàn thành', 'canceled', 'đã hủy'].includes(status)) return false;

      const resStart = new Date(res.ngay_den).getTime();
      const resEnd = new Date(res.ngay_di).getTime();
      // Điều kiện trùng: (Start A < End B) và (End A > Start B)
      return start < resEnd && end > resStart;
    });

    return !isConflict;
  });

  return availableRooms;
};

/**
 * Xử lý nhận phòng (Walk-in hoặc khách đặt trước)
 * Sử dụng writeBatch để đảm bảo Atomic (Tính toàn vẹn dữ liệu)
 * 
 * @param guestData Dữ liệu đặt/nhận phòng
 * @param isWalkIn true nếu khách tự đến không đặt trước, false nếu đã có booking
 */
export const processCheckIn = async (guestData: Reservation, isWalkIn: boolean = true): Promise<void> => {
  const batch = writeBatch(db);

  // Ép kiểu tiền cọc thành String (Decimal)
  const tienCocString = typeof guestData.tien_coc === 'string' ? guestData.tien_coc : String(guestData.tien_coc || '0');

  if (isWalkIn) {
    // WALK-IN: Tạo mới document vào reservations
    const newResRef = doc(collection(db, 'reservations'));
    
    const payload: Reservation = {
      ...guestData,
      tien_coc: tienCocString,
      // Hardcode trạng thái là Checked-in
      trang_thai_booking: 'Checked-in',
      ma_booking: guestData.ma_booking || `WI-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: Timestamp.now()
    };
    
    batch.set(newResRef, payload);
  } else {
    // KHÁCH ĐẶT TRƯỚC: Cập nhật document đã có trong reservations
    if (!guestData.id) {
      throw new Error("Không tìm thấy ID của Booking để cập nhật!");
    }
    const resRef = doc(db, 'reservations', guestData.id);
    
    // FIX BUG #2: Ghi cả so_phong để đồng bộ khi Lễ tân gán phòng mới cho khách chưa có phòng
    batch.update(resRef, {
      so_dien_thoai: guestData.so_dien_thoai,
      cccd: guestData.cccd,
      so_phong: guestData.so_phong,
      tien_coc: tienCocString,
      trang_thai_booking: 'Checked-in'
    });
  }

  // ĐỒNG THỜI: Đổi trạng thái phòng thành 'Occupied'
  // FIX: Tìm ID tài liệu thực tế của phòng dựa trên so_phong
  const roomQuery = query(collection(db, 'rooms'), where('so_phong', '==', guestData.so_phong));
  const roomSnapshot = await getDocs(roomQuery);
  
  if (!roomSnapshot.empty) {
    const roomDocId = roomSnapshot.docs[0].id;
    const roomRef = doc(db, 'rooms', roomDocId);
    batch.update(roomRef, {
      trang_thai_vat_ly: 'Occupied'
    });
  } else {
    // Nếu không tìm thấy phòng, ta có thể log lỗi hoặc bỏ qua tùy nghiệp vụ
    console.warn(`Không tìm thấy tài liệu phòng cho số phòng: ${guestData.so_phong}`);
  }

  // Thực thi Batch
  await batch.commit();
};
