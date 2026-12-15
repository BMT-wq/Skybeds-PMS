import { writeBatch, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Room, RoomCategory } from '@/types';

/**
 * Khởi tạo dữ liệu gốc (Master Data) cho toàn bộ module phòng và danh mục
 * Sử dụng writeBatch để tối ưu hiệu suất và đảm bảo tính ACID
 * Chú ý: Dữ liệu này sẽ GHI ĐÈ (Overwrite) lên các document trùng ID.
 * Để dọn dẹp sạch sẽ dữ liệu rác cũ, vui lòng vào Firebase Console > Firestore Database > Xóa thủ công collections 'rooms' và 'room_categories' trước khi chạy.
 */
export const setupMasterData = async (): Promise<void> => {
  const batch = writeBatch(db);

  // 1. Dữ liệu Categories
  const mockCategories: RoomCategory[] = [
    {
      ma_loai_phong: 'STD',
      ten_loai_phong: 'Phòng Standard',
      gia_mac_dinh: '500000',
      mieu_ta: 'Phòng tiêu chuẩn ấm cúng, đầy đủ tiện nghi cho kỳ nghỉ ngắn.',
      maxOccupancy: 2,
      images: ['/images/room-std.jpg'],
      area_sqm: 22,
      bed_type: '1 giường Queen',
      view: 'Hướng phố',
      amenities: ['Wi-Fi', 'Điều hòa', 'TV', 'Nước nóng'],
    },
    {
      ma_loai_phong: 'DLX',
      ten_loai_phong: 'Phòng Deluxe',
      gia_mac_dinh: '1000000',
      mieu_ta: 'Không gian rộng hơn, cửa sổ lớn và khu vực nghỉ riêng.',
      maxOccupancy: 2,
      images: ['/images/room-dlx.jpg'],
      area_sqm: 30,
      bed_type: '1 giường King',
      view: 'Hướng vườn',
      amenities: ['Wi-Fi', 'Điều hòa', 'Minibar', 'Bồn tắm'],
    },
    {
      ma_loai_phong: 'SUP',
      ten_loai_phong: 'Phòng Superior',
      gia_mac_dinh: '750000',
      mieu_ta: 'Phòng thượng hạng, ban công riêng nhìn ra thành phố.',
      maxOccupancy: 3,
      images: ['/images/room-sup.jpg'],
      area_sqm: 28,
      bed_type: '1 giường King + 1 sofa',
      view: 'Ban công hướng thành phố',
      amenities: ['Wi-Fi', 'Điều hòa', 'Ban công', 'Ấm đun nước'],
    },
    {
      ma_loai_phong: 'SUT',
      ten_loai_phong: 'Phòng Suite',
      gia_mac_dinh: '2000000',
      mieu_ta: 'Suite cao cấp gồm phòng khách riêng và tầm nhìn rộng.',
      maxOccupancy: 4,
      images: ['/images/room-sut.jpg'],
      area_sqm: 45,
      bed_type: '1 giường King + sofa bed',
      view: 'Hướng biển',
      amenities: ['Wi-Fi', 'Điều hòa', 'Ban công', 'Phòng khách', 'Minibar'],
    },
  ];

  mockCategories.forEach(cat => {
    // ID là mã loại phòng
    const catRef = doc(db, 'room_categories', cat.ma_loai_phong);
    batch.set(catRef, cat);
  });

  // 2. Dữ liệu Rooms
  const mockRooms: Room[] = [
    // Standard Rooms (101-105) - Khớp với mã loại phòng STD
    { so_phong: '101', ma_loai_phong: 'STD', gia_phong: '500000', trang_thai_vat_ly: 'Available' },
    { so_phong: '102', ma_loai_phong: 'STD', gia_phong: '500000', trang_thai_vat_ly: 'Available' },
    { so_phong: '103', ma_loai_phong: 'STD', gia_phong: '500000', trang_thai_vat_ly: 'Available' },
    { so_phong: '104', ma_loai_phong: 'STD', gia_phong: '500000', trang_thai_vat_ly: 'Available' },
    { so_phong: '105', ma_loai_phong: 'STD', gia_phong: '500000', trang_thai_vat_ly: 'Available' },
    
    // Deluxe Rooms (201-205) - Khớp với mã loại phòng DLX
    { so_phong: '201', ma_loai_phong: 'DLX', gia_phong: '1000000', trang_thai_vat_ly: 'Available' },
    { so_phong: '202', ma_loai_phong: 'DLX', gia_phong: '1000000', trang_thai_vat_ly: 'Available' },
    { so_phong: '203', ma_loai_phong: 'DLX', gia_phong: '1000000', trang_thai_vat_ly: 'Available' },
    { so_phong: '204', ma_loai_phong: 'DLX', gia_phong: '1000000', trang_thai_vat_ly: 'Available' },
    { so_phong: '205', ma_loai_phong: 'DLX', gia_phong: '1000000', trang_thai_vat_ly: 'Available' },
    
    // Superior Rooms (301-305) - Khớp với mã loại phòng SUP
    { so_phong: '301', ma_loai_phong: 'SUP', gia_phong: '750000', trang_thai_vat_ly: 'Available' },
    { so_phong: '302', ma_loai_phong: 'SUP', gia_phong: '750000', trang_thai_vat_ly: 'Available' },
    { so_phong: '303', ma_loai_phong: 'SUP', gia_phong: '750000', trang_thai_vat_ly: 'Available' },
    { so_phong: '304', ma_loai_phong: 'SUP', gia_phong: '750000', trang_thai_vat_ly: 'Available' },
    { so_phong: '305', ma_loai_phong: 'SUP', gia_phong: '750000', trang_thai_vat_ly: 'Available' },

    // Suite Rooms (401-405) - Khớp với mã loại phòng SUT
    { so_phong: '401', ma_loai_phong: 'SUT', gia_phong: '2000000', trang_thai_vat_ly: 'Available' },
    { so_phong: '402', ma_loai_phong: 'SUT', gia_phong: '2000000', trang_thai_vat_ly: 'Available' },
    { so_phong: '403', ma_loai_phong: 'SUT', gia_phong: '2000000', trang_thai_vat_ly: 'Available' },
    { so_phong: '404', ma_loai_phong: 'SUT', gia_phong: '2000000', trang_thai_vat_ly: 'Available' },
    { so_phong: '405', ma_loai_phong: 'SUT', gia_phong: '2000000', trang_thai_vat_ly: 'Available' }
  ];

  mockRooms.forEach(room => {
    // ID là số phòng
    const roomRef = doc(db, 'rooms', room.so_phong);
    batch.set(roomRef, room);
  });

  // 3. Gửi toàn bộ thao tác trong 1 request duy nhất
  await batch.commit();
};
