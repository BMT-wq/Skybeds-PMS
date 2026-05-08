'use client';
import React, { useState } from 'react';
import { collection, addDoc, Timestamp, writeBatch, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const STATUS_BOOKING = ['Đã xác nhận', 'Checked-in', 'Checked-out', 'Pending', 'Canceled'];
const ROOM_TYPES = ['STD', 'SUP', 'DLX', 'SUITE'];
const FIRST_NAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý'];
const MIDDLE_NAMES = ['Văn', 'Thị', 'Đức', 'Hữu', 'Minh', 'Ngọc', 'Hải', 'Thanh', 'Tuấn', 'Thùy'];
const LAST_NAMES = ['Anh', 'Bình', 'Cường', 'Dũng', 'Em', 'Hà', 'Hưng', 'Linh', 'Lan', 'Nam', 'Phong', 'Quân', 'Tâm', 'Trang'];

const getRandomItem = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const getRandomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const getRandomName = () => `${getRandomItem(FIRST_NAMES)} ${getRandomItem(MIDDLE_NAMES)} ${getRandomItem(LAST_NAMES)}`;
const getRandomPhone = () => `0${getRandomInt(900000000, 999999999)}`;
const getRandomCCCD = () => `0${getRandomInt(10000000000, 99999999999)}`;

export default function SeedPage() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const generateData = async () => {
    setLoading(true);
    setMessage('Đang bắt đầu tạo 500 dữ liệu mẫu cho tháng 5...');
    try {
      let batch = writeBatch(db);
      let operationCount = 0;

      for (let i = 0; i < 500; i++) {
        // Random date in May 2026
        const day = getRandomInt(1, 28);
        const checkInDate = new Date(2026, 4, day); // month 4 is May
        
        const checkOutDate = new Date(checkInDate);
        checkOutDate.setDate(checkOutDate.getDate() + getRandomInt(1, 4));

        const strCheckIn = checkInDate.toISOString().split('T')[0];
        const strCheckOut = checkOutDate.toISOString().split('T')[0];
        
        const maBooking = `BK-${getRandomInt(10000, 99999)}`;
        const roomType = getRandomItem(ROOM_TYPES);
        const tongTien = getRandomInt(500000, 5000000).toString();

        // Xử lý logic trạng thái hợp lý theo ngày hiện tại
        const now = new Date();
        const todayNormalized = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const checkInNormalized = checkInDate.getTime();
        const checkOutNormalized = checkOutDate.getTime();

        let trangThai = 'Đã xác nhận';
        if (checkInNormalized > todayNormalized) {
          // Khách đến trong tương lai (sau 8/5)
          trangThai = getRandomItem(['Đã xác nhận', 'Pending']);
        } else if (checkInNormalized === todayNormalized) {
          // Khách check-in hôm nay (8/5)
          trangThai = 'Checked-in';
        } else if (checkInNormalized < todayNormalized && checkOutNormalized > todayNormalized) {
          // Khách đến trước 8/5 và chưa đi -> Đang lưu trú
          trangThai = 'Checked-in';
        } else {
          // Ngày đi (checkOut) đã qua (trước 8/5)
          trangThai = getRandomItem(['Checked-out', 'Canceled']);
        }

        // 1. Tạo Đặt phòng (reservations)
        const resRef = doc(collection(db, 'reservations'));
        batch.set(resRef, {
          ma_booking: maBooking,
          ho_ten_khach: getRandomName(),
          so_dien_thoai: getRandomPhone(),
          cccd: getRandomCCCD(),
          so_phong: `${getRandomInt(1, 5)}0${getRandomInt(1, 9)}`,
          ma_loai_phong: roomType,
          ngay_den: strCheckIn,
          ngay_di: strCheckOut,
          tong_tien: tongTien,
          tien_coc: (Number(tongTien) * 0.3).toString(),
          trang_thai_booking: trangThai,
          createdAt: Timestamp.fromDate(new Date(checkInDate.getTime() - 86400000))
        });
        operationCount++;

        // 2. Nếu trạng thái là Checked-out, tạo hóa đơn (invoices)
        if (trangThai === 'Checked-out') {
          const invRef = doc(collection(db, 'invoices'));
          batch.set(invRef, {
            ma_hoa_don: `INV-${getRandomInt(100000, 999999)}`,
            ma_booking: maBooking,
            ho_ten_khach: getRandomName(),
            ngay_thanh_toan: strCheckOut,
            tong_cong: tongTien,
            phu_thu: '0',
            giam_gia: '0',
            trang_thai: 'Đã thanh toán',
            phuong_thuc: getRandomItem(['Tiền mặt', 'Chuyển khoản', 'Thẻ tín dụng']),
            createdAt: Timestamp.fromDate(checkOutDate)
          });
          operationCount++;
        }

        // 3. Tạo một số nhiệm vụ buồng phòng (housekeeping_tasks)
        if (Math.random() > 0.5) {
          const hkRef = doc(collection(db, 'housekeeping_tasks'));
          batch.set(hkRef, {
            ma_phong: `${getRandomInt(1, 5)}0${getRandomInt(1, 9)}`,
            loai_nhiem_vu: getRandomItem(['Dọn phòng hàng ngày', 'Dọn phòng trả', 'Bổ sung minibar', 'Sửa chữa thiết bị']),
            muc_do: getRandomItem(['Bình thường', 'Khẩn cấp']),
            trang_thai: getRandomItem(['Chờ xử lý', 'Đang dọn', 'Hoàn thành']),
            ghi_chu: 'Khách yêu cầu',
            createdAt: Timestamp.now()
          });
          operationCount++;
        }

        // Commit batch nếu vượt quá giới hạn (500 ops)
        if (operationCount > 400) {
          await batch.commit();
          batch = writeBatch(db);
          operationCount = 0;
        }
      }

      if (operationCount > 0) {
        await batch.commit();
      }

      setMessage('Đã tạo thành công 500 dữ liệu mẫu cho tháng 5/2026!');
    } catch (error) {
      console.error(error);
      setMessage('Có lỗi xảy ra khi tạo dữ liệu.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-lg mx-auto mt-20 bg-white rounded-xl shadow-lg text-center">
      <h1 className="text-2xl font-bold mb-4">Công cụ sinh dữ liệu mẫu</h1>
      <p className="text-slate-500 mb-8">Click vào nút bên dưới để tạo 50 bản ghi đặt phòng, hóa đơn và nhiệm vụ buồng phòng ngẫu nhiên vào Firebase.</p>
      
      <button 
        onClick={generateData}
        disabled={loading}
        className="px-6 py-3 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-all"
      >
        {loading ? 'Đang tạo dữ liệu (Khoảng 5s)...' : 'Tạo 500 dữ liệu mẫu'}
      </button>

      {message && (
        <p className={`mt-6 font-semibold ${message.includes('lỗi') ? 'text-red-500' : 'text-emerald-500'}`}>
          {message}
        </p>
      )}
    </div>
  );
}
