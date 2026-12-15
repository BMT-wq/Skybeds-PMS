'use client';
import React, { useState } from 'react';
import { collection, Timestamp, writeBatch, doc, getDocs, query, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { setupMasterData } from '@/services/roomService';
import { Toast, ToastState } from '@/components/ui/Toast';

const ROOM_TYPES = ['STD', 'DLX', 'SUP', 'SUT'];
const ROOM_PRICES: Record<string, number> = {
  'STD': 500000,
  'SUP': 750000,
  'DLX': 1000000,
  'SUT': 2000000
};

const FIRST_NAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý'];
const MIDDLE_NAMES = ['Văn', 'Thị', 'Đức', 'Hữu', 'Minh', 'Ngọc', 'Hải', 'Thanh', 'Tuấn', 'Thùy'];
const LAST_NAMES = ['Anh', 'Bình', 'Cường', 'Dũng', 'Em', 'Hà', 'Hưng', 'Linh', 'Lan', 'Nam', 'Phong', 'Quân', 'Tâm', 'Trang'];

const getRandomItem = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const getRandomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const getRandomName = () => `${getRandomItem(FIRST_NAMES)} ${getRandomItem(MIDDLE_NAMES)} ${getRandomItem(LAST_NAMES)}`;
const getRandomPhone = () => `0${getRandomInt(900000000, 999999999)}`;
const getRandomCCCD = () => `0${getRandomInt(10000000000, 99999999999)}`;

const getRandomRoom = (type: string) => {
  let floor = 1;
  if (type === 'DLX') floor = 2;
  if (type === 'SUP') floor = 3;
  if (type === 'SUT') floor = 4;
  return `${floor}0${getRandomInt(1, 5)}`;
};

export default function SeedPage() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const clearCollectionRecursive = async (collectionName: string) => {
    let deletedCount = 0;
    while (true) {
      const q = query(collection(db, collectionName), limit(500));
      const snap = await getDocs(q);
      if (snap.empty) break;

      const batch = writeBatch(db);
      snap.docs.forEach(d => batch.delete(d.ref));
      await batch.commit();
      deletedCount += snap.size;
      setMessage(`Đang dọn dẹp ${collectionName}... (Đã xóa ${deletedCount})`);
    }
  };

  const handleClearData = async () => {
    if (!confirmDelete) {
      setToast({ type: 'error', message: 'Vui lòng tích vào ô xác nhận trước khi xóa!' });
      return;
    }
    setLoading(true);
    try {
      setMessage('Bắt đầu quy trình dọn dẹp triệt để...');
      await clearCollectionRecursive('reservations');
      await clearCollectionRecursive('invoices');
      await clearCollectionRecursive('housekeeping_tasks');
      await clearCollectionRecursive('rooms');
      await clearCollectionRecursive('room_categories');
      setMessage('Hệ thống đã sạch sẽ hoàn toàn!');
      setConfirmDelete(false);
    } catch (error) {
      console.error(error);
      setMessage('Lỗi khi dọn dẹp hệ thống.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetupMaster = async () => {
    setLoading(true);
    setMessage('Đang khởi tạo danh mục phòng và danh sách phòng...');
    try {
      await setupMasterData();
      setMessage('Khởi tạo Master Data thành công! (Phòng 101-405)');
    } catch (error) {
      console.error(error);
      setMessage('Lỗi khi khởi tạo Master Data.');
    } finally {
      setLoading(false);
    }
  };

  const generateData = async () => {
    setLoading(true);
    setMessage('Đang bắt đầu tạo 50 dữ liệu mẫu chuẩn cho tháng 5...');
    try {
      let batch = writeBatch(db);
      let operationCount = 0;

      for (let i = 0; i < 50; i++) {
        const day = getRandomInt(1, 28);
        const checkInDate = new Date(2026, 4, day);
        const nights = getRandomInt(1, 4);
        const checkOutDate = new Date(checkInDate);
        checkOutDate.setDate(checkOutDate.getDate() + nights);
        
        const strCheckIn = checkInDate.toISOString().split('T')[0];
        const strCheckOut = checkOutDate.toISOString().split('T')[0];
        const maBooking = `BK-${getRandomInt(10000, 99999)}`;
        const roomType = getRandomItem(ROOM_TYPES);
        const roomNumber = getRandomRoom(roomType);
        
        const pricePerNight = ROOM_PRICES[roomType] || 500000;
        const totalAmount = nights * pricePerNight;
        const deposit = Math.round(totalAmount * 0.3);

        const now = new Date();
        const todayNormalized = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const checkInNormalized = checkInDate.getTime();
        const checkOutNormalized = checkOutDate.getTime();
        
        let trangThai = 'Đã xác nhận';
        if (checkInNormalized > todayNormalized) {
          trangThai = getRandomItem(['Đã xác nhận', 'Pending']);
        } else if (checkInNormalized <= todayNormalized && checkOutNormalized > todayNormalized) {
          trangThai = 'Checked-in';
        } else {
          trangThai = getRandomItem(['Checked-out', 'Canceled']);
        }

        const resRef = doc(collection(db, 'reservations'));
        batch.set(resRef, {
          ma_booking: maBooking,
          ho_ten_khach: getRandomName(),
          so_dien_thoai: getRandomPhone(),
          cccd: getRandomCCCD(),
          so_phong: roomNumber,
          ma_loai_phong: roomType,
          ngay_den: strCheckIn,
          ngay_di: strCheckOut,
          tong_tien: totalAmount.toString(),
          tien_coc: deposit.toString(),
          trang_thai_booking: trangThai,
          createdAt: Timestamp.fromDate(new Date(checkInDate.getTime() - 86400000))
        });
        operationCount++;

        if (trangThai === 'Checked-out') {
          const invRef = doc(collection(db, 'invoices'));
          batch.set(invRef, {
            ma_hoa_don: `INV-${getRandomInt(100000, 999999)}`,
            ma_booking: maBooking,
            ho_ten_khach: getRandomName(),
            ngay_thanh_toan: strCheckOut,
            tong_cong: totalAmount,
            phu_thu: 0,
            giam_tru: 0,
            trang_thai: 'Đã thanh toán',
            hinh_thuc_tt: getRandomItem(['Tiền mặt', 'Chuyển khoản ngân hàng', 'Thẻ tín dụng', 'MoMo']),
            createdAt: Timestamp.fromDate(checkOutDate)
          });
          operationCount++;
        }

        if (Math.random() > 0.6) {
          const hkRef = doc(collection(db, 'housekeeping_tasks'));
          batch.set(hkRef, {
            room: roomNumber,
            task: getRandomItem(['Dọn phòng trống (Checkout)', 'Dọn phòng khách đang ở (Make up)', 'Bổ sung Minibar', 'Xử lý sự cố kỹ thuật']),
            priority: getRandomItem(['Thường', 'Cao', 'Khẩn cấp']),
            assignedTo: getRandomItem(['Nguyễn Văn A', 'Trần Thị B', 'Lê Văn C']),
            status: getRandomItem(['Chờ xử lý', 'Đang thực hiện', 'Hoàn thành']),
            notes: 'Dữ liệu mẫu',
            requestedAt: Timestamp.now()
          });
          operationCount++;
        }

        if (operationCount > 400) {
          await batch.commit();
          batch = writeBatch(db);
          operationCount = 0;
        }
      }
      if (operationCount > 0) await batch.commit();
      setMessage('Đã tạo thành công 50 dữ liệu mẫu chuẩn xác!');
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
      <p className="text-slate-500 mb-8">Dọn dẹp triệt để dữ liệu lỗi và khởi tạo hệ thống mới.</p>
      
      <div className="flex flex-col gap-4">
        <div className="bg-rose-50 p-4 rounded-xl border border-rose-100 mb-2">
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <input 
              type="checkbox" 
              id="confirm-delete-checkbox"
              checked={confirmDelete} 
              onChange={e => setConfirmDelete(e.target.checked)}
              className="w-5 h-5 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
            />
            <span className="text-sm font-semibold text-rose-700">Tôi chắc chắn muốn XÓA TRIỆT ĐỂ dữ liệu</span>
          </label>
        </div>

        <button 
          onClick={handleClearData}
          disabled={loading || !confirmDelete}
          id="clear-data-btn"
          className="px-6 py-3 bg-rose-600 text-white font-bold rounded-lg hover:bg-rose-700 disabled:opacity-30 transition-all shadow-lg shadow-rose-500/20"
        >
          {loading ? 'Đang dọn dẹp...' : '0. Xóa triệt để (Xóa sạch 2800+ bản ghi)'}
        </button>

        <button 
          onClick={handleSetupMaster}
          disabled={loading}
          id="setup-master-btn"
          className="px-6 py-3 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-all shadow-lg shadow-emerald-500/20"
        >
          {loading ? 'Đang xử lý...' : '1. Khởi tạo Master Data (Phòng 101-405)'}
        </button>

        <button 
          onClick={generateData}
          disabled={loading}
          id="seed-data-btn"
          className="px-6 py-3 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-all shadow-lg shadow-blue-500/20"
        >
          {loading ? 'Đang tạo dữ liệu...' : '2. Tạo đúng 50 mẫu (Tháng 5/2026)'}
        </button>
      </div>

      {message && (
        <div className={`mt-6 p-4 rounded-xl font-semibold border ${message.includes('lỗi') ? 'bg-red-50 text-red-600 border-red-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
          <p id="progress-message">{message}</p>
        </div>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
