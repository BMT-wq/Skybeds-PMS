'use client';

import React, { useState, useEffect } from 'react';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Toast, ToastState } from '@/components/ui/Toast';
import { saveReservation } from '@/services/reservationService';
import { Reservation } from '@/types';
import { Eye, Edit, Trash } from 'lucide-react';

export default function ReservationsPage() {
  const [data, setData] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isFetchingRooms, setIsFetchingRooms] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [form, setForm] = useState<Reservation>({
    ho_ten_khach: '',
    so_dien_thoai: '',
    ngay_den: '',
    ngay_di: '',
    ma_loai_phong: 'Standard',
    so_phong: '',
    tong_tien: '',
  });

  // Lắng nghe dữ liệu real-time từ Firestore
  useEffect(() => {
    const q = query(collection(db, "reservations"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Reservation[];
      setData(docs);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const resetForm = () => {
    setForm({
      ho_ten_khach: '',
      so_dien_thoai: '',
      ngay_den: '',
      ngay_di: '',
      ma_loai_phong: 'Standard',
      so_phong: '',
      tong_tien: '',
    });
  };

  // Validation: Không cho phép ngay_di nhỏ hơn hoặc bằng ngay_den
  const isDateValid = form.ngay_den && form.ngay_di && new Date(form.ngay_di) > new Date(form.ngay_den);

  // Giả lập logic tìm phòng khi thay đổi thông tin lưu trú
  useEffect(() => {
    if (form.ngay_den && form.ngay_di && isDateValid && form.ma_loai_phong) {
      const fetchRooms = async () => {
        setIsFetchingRooms(true);
        try {
          // TODO: Gọi service tìm phòng thực tế ở đây
          await new Promise(resolve => setTimeout(resolve, 800));
        } finally {
          setIsFetchingRooms(false);
        }
      };
      fetchRooms();
    }
  }, [form.ngay_den, form.ngay_di, form.ma_loai_phong, isDateValid]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation: Bắt buộc nhập ho_ten_khach và so_dien_thoai
    if (!form.ho_ten_khach || !form.so_dien_thoai) {
      setToast({ type: 'error', message: 'Bắt buộc nhập họ tên khách và số điện thoại.' });
      return;
    }

    if (!isDateValid) {
      setToast({ type: 'error', message: 'Không cho phép ngày đi nhỏ hơn hoặc bằng ngày đến.' });
      return;
    }

    setSubmitting(true);
    try {
      // Gọi service lưu Firebase
      await saveReservation(form);
      
      // Xử lý UI sau khi lưu thành công
      setToast({ type: 'success', message: 'Lưu đặt phòng thành công!' });
      setModalOpen(false); // tự động đóng Modal
      resetForm();         // làm mới form (bảng tự làm mới do onSnapshot)
    } catch (error: any) {
      console.error(error);
      setToast({ type: 'error', message: error.message || 'Có lỗi xảy ra khi lưu đặt phòng.' });
    } finally {
      setSubmitting(false); // Xóa trạng thái Loading trên nút Lưu
    }
  };

  const COLUMNS = [
    { key: 'ma_booking', label: 'Mã Booking', render: (v: string) => <span className="font-bold text-[#4EB5C3] font-mono">{v}</span> },
    { key: 'ho_ten_khach', label: 'Tên khách' },
    { key: 'so_dien_thoai', label: 'SĐT' },
    { key: 'so_phong', label: 'Phòng' },
    { key: 'ngay_den', label: 'Ngày đến' },
    { key: 'ngay_di', label: 'Ngày đi' },
    { key: 'tong_tien', label: 'Tổng tiền', render: (v: string) => <span className="font-semibold text-slate-700">{v ? Number(v).toLocaleString('vi-VN') + ' ₫' : ''}</span> },
    { key: 'trang_thai_booking', label: 'Trạng thái', render: (v: string) => <Badge label={v || 'Pending'} /> },
  ];

  return (
    <div className="p-6 space-y-6 animate-in fade-in duration-500 h-full overflow-y-auto">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-[26px] font-bold text-slate-900 tracking-tight">Reservations Module</h1>
          <p className="text-slate-500 text-sm mt-1">Tuân thủ cấu trúc Bài TH 04 • Firebase Firestore</p>
        </div>
      </div>

      <DataTable
        title="Danh sách đặt phòng"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={['ho_ten_khach', 'so_dien_thoai', 'ma_booking', 'so_phong']}
        dateRangeKey="ngay_den"
        onAdd={() => { resetForm(); setModalOpen(true); }}
        addLabel="Tạo đặt phòng mới"
        actions={(row) => (
          <>
            <button className="p-1.5 text-slate-400 hover:text-[#4EB5C3] hover:bg-cyan-50 rounded-lg transition-colors" title="Xem chi tiết">
              <Eye className="w-4 h-4" />
            </button>
            <button className="p-1.5 text-slate-400 hover:text-amber-500 hover:bg-amber-50 rounded-lg transition-colors" title="Chỉnh sửa">
              <Edit className="w-4 h-4" />
            </button>
            <button className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Xóa">
              <Trash className="w-4 h-4" />
            </button>
          </>
        )}
      />

      <Modal 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        title="Tạo đặt phòng mới" 
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* KHU VỰC 1: THÔNG TIN KHÁCH HÀNG */}
          <div>
            <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Thông tin khách hàng</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Họ tên khách *</label>
                <input required value={form.ho_ten_khach} onChange={e => setForm({...form, ho_ten_khach: e.target.value})} className="input-field w-full" placeholder="Nhập họ tên..." />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Số điện thoại *</label>
                <input required type="tel" value={form.so_dien_thoai} onChange={e => setForm({...form, so_dien_thoai: e.target.value})} className="input-field w-full" placeholder="Nhập số điện thoại..." />
              </div>
            </div>
          </div>

          <hr className="my-4 border-slate-200" />

          {/* KHU VỰC 2: THÔNG TIN LƯU TRÚ */}
          <div>
            <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Thông tin lưu trú</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Ngày đến *</label>
                <input required type="date" value={form.ngay_den} onChange={e => setForm({...form, ngay_den: e.target.value})} className="input-field w-full" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Ngày đi *</label>
                <input required type="date" value={form.ngay_di} onChange={e => setForm({...form, ngay_di: e.target.value})} className="input-field w-full" />
                {!isDateValid && form.ngay_di && <p className="text-xs text-red-500 mt-1 font-medium">Lỗi: Ngày đi phải lớn hơn ngày đến</p>}
              </div>
              
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Mã loại phòng *</label>
                <select required value={form.ma_loai_phong} onChange={e => setForm({...form, ma_loai_phong: e.target.value})} className="input-field w-full">
                  <option value="Standard">Standard</option>
                  <option value="Deluxe">Deluxe</option>
                  <option value="Suite">Suite</option>
                  <option value="Penthouse">Penthouse</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Số phòng *</label>
                {isFetchingRooms ? (
                  <select disabled className="input-field w-full bg-slate-50 text-slate-400 animate-pulse border-slate-200">
                    <option>Đang tìm phòng trống...</option>
                  </select>
                ) : (
                  <input required value={form.so_phong} onChange={e => setForm({...form, so_phong: e.target.value})} className="input-field w-full" placeholder="Ví dụ: 101" />
                )}
              </div>

              <div className="col-span-2">
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Tổng tiền thanh toán (VNĐ) *</label>
                <input required type="number" value={form.tong_tien} onChange={e => setForm({...form, tong_tien: e.target.value})} className="input-field w-full font-bold text-lg text-[#4EB5C3]" placeholder="1500000" />
                <p className="text-xs text-slate-400 mt-1 italic">Hệ thống sẽ tự động lưu dưới dạng String để Backend C# phân tích (Decimal logic).</p>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-5 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors">Đóng</button>
            <button type="submit" disabled={submitting || !isDateValid} className="px-6 py-2 bg-[#4EB5C3] text-white rounded-xl text-sm font-bold hover:bg-[#3da4b2] disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-cyan-500/20 transition-all">
              {submitting ? 'Đang xử lý...' : 'Lưu đặt phòng'}
            </button>
          </div>
        </form>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
