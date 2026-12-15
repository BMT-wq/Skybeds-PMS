'use client';

/**
 * MODULE: TÌM KIẾM ĐẶT PHÒNG (BOOKING SEARCH)
 * Chức năng: Tìm kiếm, Lọc, Thêm, Xóa, Sửa đặt phòng thời gian thực với Firebase Firestore.
 */

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Edit, Trash2, Eye, Edit3 } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Toast, ToastState } from '@/components/ui/Toast';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { db } from '@/lib/firebase';
import { calculateStayTotal, filterAvailableRooms } from '@/services/pricingService';
import { Reservation, Room, RoomCategory } from '@/types';
import { 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  Timestamp,
  doc,
  deleteDoc,
  updateDoc
} from 'firebase/firestore';

// Trạng thái booking thống nhất với Reception
const STATUS_OPTIONS = ['Đã xác nhận', 'Checked-in', 'Checked-out', 'Pending', 'Canceled'];

function BookingSearchLogic() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams?.get('q') || '';

  // --- States ---
  const [data, setData]       = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isEditingTotal, setIsEditingTotal] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Reservation | null>(null);

  // Firestore rooms & room_categories
  const [allRooms, setAllRooms] = useState<Room[]>([]);
  const [roomCategories, setRoomCategories] = useState<RoomCategory[]>([]);

  // Form state
  const [form, setForm] = useState({
    ho_ten_khach: '',
    so_dien_thoai: '',
    cccd: '',
    so_phong: '',
    ma_loai_phong: '',
    ngay_den: '',
    ngay_di: '',
    tong_tien: '',
    tien_coc: '0',
    trang_thai_booking: 'Đã xác nhận'
  });

  // --- Lắng nghe Reservations real-time ---
  useEffect(() => {
    const q = query(collection(db, "reservations"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as Reservation[];
      setData(docs);
      setLoading(false);
    }, (error) => {
      console.error("Lỗi kết nối Firestore:", error);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // --- Lắng nghe Rooms real-time từ Firestore ---
  useEffect(() => {
    const q = query(collection(db, "rooms"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const rooms = snapshot.docs.map(d => d.data() as Room);
      setAllRooms(rooms.sort((a, b) => a.so_phong.localeCompare(b.so_phong)));
    });
    return () => unsubscribe();
  }, []);

  // --- Lắng nghe Room Categories real-time từ Firestore ---
  useEffect(() => {
    const q = query(collection(db, "room_categories"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const cats = snapshot.docs.map(d => d.data() as RoomCategory);
      setRoomCategories(cats);
      if (!form.ma_loai_phong && cats.length > 0) {
        setForm(prev => ({ ...prev, ma_loai_phong: cats[0].ma_loai_phong }));
      }
    });
    return () => unsubscribe();
  }, [form.ma_loai_phong]);

  // --- Lọc phòng khả dụng (dùng chung công thức với Lễ tân) ---
  const availableRooms = useMemo(() => {
    if (!form.ma_loai_phong || !form.ngay_den || !form.ngay_di) return [];
    return filterAvailableRooms(allRooms, data, form.ngay_den, form.ngay_di, {
      roomType: form.ma_loai_phong,
      ignoreReservationId: isEditing ? selectedId ?? undefined : undefined,
    });
  }, [form.ma_loai_phong, form.ngay_den, form.ngay_di, data, allRooms, isEditing, selectedId]);

  const isDateValid = form.ngay_den && form.ngay_di && new Date(form.ngay_di) > new Date(form.ngay_den);

  // Tự động tính tổng tiền (ngày thường / cuối tuần / ngày lễ)
  useEffect(() => {
    if (isDateValid && form.ma_loai_phong && !isEditingTotal) {
      const category = roomCategories.find(c => c.ma_loai_phong === form.ma_loai_phong);
      if (!category) return;
      const total = calculateStayTotal(category, form.ngay_den, form.ngay_di);
      setForm(prev => ({ ...prev, tong_tien: total.toString() }));
    }
  }, [form.ngay_den, form.ngay_di, form.ma_loai_phong, isEditingTotal, isDateValid, roomCategories]);

  useEffect(() => {
    if (form.so_phong && availableRooms.length > 0 && !availableRooms.find(r => r.so_phong === form.so_phong)) {
      setForm(prev => ({ ...prev, so_phong: '' }));
    }
  }, [availableRooms, form.so_phong]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.ho_ten_khach || !form.so_dien_thoai || !form.cccd || !form.so_phong) {
      setToast({ type: 'error', message: 'Vui lòng nhập đủ các trường bắt buộc (*)' });
      return;
    }
    if (!isDateValid) {
      setToast({ type: 'error', message: 'Ngày đi phải lớn hơn ngày đến!' });
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ho_ten_khach: form.ho_ten_khach,
        so_dien_thoai: form.so_dien_thoai,
        cccd: form.cccd,
        so_phong: form.so_phong,
        ma_loai_phong: form.ma_loai_phong,
        ngay_den: form.ngay_den,
        ngay_di: form.ngay_di,
        tong_tien: form.tong_tien,
        tien_coc: form.tien_coc || '0',
        trang_thai_booking: form.trang_thai_booking,
      };
      if (isEditing && selectedId) {
        await updateDoc(doc(db, "reservations", selectedId), payload);
      } else {
        await addDoc(collection(db, "reservations"), {
          ...payload,
          ma_booking: `BK-${Math.floor(1000 + Math.random() * 9000)}`,
          createdAt: Timestamp.now()
        });
      }
      setModalOpen(false);
      resetForm();
      setToast({ type: 'success', message: isEditing ? 'Đã cập nhật đặt phòng.' : 'Đã tạo đặt phòng mới.' });
    } catch (error) {
      console.error("Lỗi khi lưu dữ liệu:", error);
      setToast({ type: 'error', message: 'Không thể lưu thông tin. Vui lòng thử lại!' });
    } finally { 
      setSubmitting(false); 
    }
  };

  const handleDelete = (id: string) => setDeleteId(id);

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteDoc(doc(db, "reservations", deleteId));
      setToast({ type: 'success', message: 'Đã xóa đặt phòng.' });
    } catch (error) {
      console.error("Lỗi khi xóa đặt phòng:", error);
      setToast({ type: 'error', message: 'Xóa thất bại!' });
    } finally {
      setDeleteId(null);
    }
  };

  const openEditModal = (res: Reservation) => {
    setForm({
      ho_ten_khach: res.ho_ten_khach || '',
      so_dien_thoai: res.so_dien_thoai || '',
      cccd: res.cccd || '',
      so_phong: res.so_phong,
      ma_loai_phong: res.ma_loai_phong,
      ngay_den: res.ngay_den,
      ngay_di: res.ngay_di,
      tong_tien: String(res.tong_tien),
      tien_coc: res.tien_coc || '0',
      trang_thai_booking: res.trang_thai_booking || 'Đã xác nhận'
    });
    setSelectedId(res.id!);
    setIsEditing(true);
    setIsEditingTotal(true);
    setModalOpen(true);
  };

  const handleView = (res: Reservation) => setDetail(res);

  const resetForm = () => {
    setForm({ 
      ho_ten_khach: '', 
      so_dien_thoai: '',
      cccd: '',
      so_phong: '', 
      ma_loai_phong: roomCategories.length > 0 ? roomCategories[0].ma_loai_phong : '', 
      ngay_den: '', 
      ngay_di: '', 
      tong_tien: '', 
      tien_coc: '0',
      trang_thai_booking: 'Đã xác nhận' 
    });
    setIsEditing(false);
    setSelectedId(null);
    setIsEditingTotal(false);
  };

  const COLUMNS = [
    { key: 'ma_booking', label: 'Mã ĐP', render: (v: string) => <span className="font-bold text-[#4EB5C3] font-mono">{v}</span> },
    { key: 'ho_ten_khach', label: 'Tên khách' },
    { key: 'so_phong',  label: 'Phòng' },
    { key: 'ma_loai_phong', label: 'Hạng', render: (v: string) => {
      const cat = roomCategories.find(c => c.ma_loai_phong === v);
      return <span>{cat?.ten_loai_phong || v}</span>;
    }},
    { key: 'ngay_den',  label: 'Ngày đến' },
    { key: 'ngay_di',   label: 'Ngày đi' },
    { key: 'trang_thai_booking', label: 'Trạng thái', render: (v: string) => <Badge label={v} /> },
    { 
      key: 'tong_tien', 
      label: 'Tổng tiền', 
      render: (v: string) => <span className="font-semibold text-slate-700">{Number(v).toLocaleString('vi-VN')} ₫</span> 
    }
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">Tìm kiếm đặt phòng</h1>
          <p className="text-slate-500 text-sm mt-1">Dữ liệu Real-time • Unified Model</p>
        </div>
      </div>

      <DataTable
        title="Danh sách đặt phòng"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={['ma_booking', 'ho_ten_khach', 'so_phong', 'so_dien_thoai', 'cccd']}
        filterKey="trang_thai_booking"
        filterOptions={STATUS_OPTIONS}
        dateRangeKey="ngay_den"
        selectable={true}
        initialSearch={initialQuery}
        onAdd={() => { resetForm(); setModalOpen(true); }}
        addLabel="Đặt phòng mới"
        actions={(row) => (
          <div className="flex items-center gap-1">
            <button onClick={() => handleView(row)} className="p-1.5 hover:bg-blue-50 text-blue-500 rounded-lg transition-colors" title="Xem chi tiết"><Eye className="w-4 h-4" /></button>
            <button onClick={() => openEditModal(row)} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg transition-colors" title="Chỉnh sửa"><Edit className="w-4 h-4" /></button>
            <button onClick={() => handleDelete(row.id)} className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg transition-colors" title="Xóa"><Trash2 className="w-4 h-4" /></button>
          </div>
        )}
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={isEditing ? "Cập nhật" : "Tạo mới"} size="lg">
        <form onSubmit={handleSubmit} className="p-0 md:p-2 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label-style">Họ tên khách *</label>
              <input required value={form.ho_ten_khach} onChange={e => setForm({...form, ho_ten_khach: e.target.value})} className="input-field w-full" />
            </div>
            <div>
              <label className="label-style">Số điện thoại *</label>
              <input required type="tel" value={form.so_dien_thoai} onChange={e => setForm({...form, so_dien_thoai: e.target.value})} className="input-field w-full" />
            </div>
            <div>
              <label className="label-style">CCCD/Passport *</label>
              <input required value={form.cccd} onChange={e => setForm({...form, cccd: e.target.value})} className="input-field w-full" />
            </div>
            <div>
              <label className="label-style">Hạng phòng</label>
              <select value={form.ma_loai_phong} onChange={e => setForm({...form, ma_loai_phong: e.target.value, so_phong: ''})} className="input-field w-full">
                {roomCategories.map(cat => <option key={cat.ma_loai_phong} value={cat.ma_loai_phong}>{cat.ten_loai_phong}</option>)}
              </select>
            </div>
            <div>
              <label className="label-style">Trạng thái</label>
              <select value={form.trang_thai_booking} onChange={e => setForm({...form, trang_thai_booking: e.target.value})} className="input-field w-full">
                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label-style">Ngày đến *</label>
              <input required type="date" value={form.ngay_den} onChange={e => setForm({...form, ngay_den: e.target.value})} className="input-field w-full" />
            </div>
            <div>
              <label className="label-style">Ngày đi *</label>
              <input required type="date" value={form.ngay_di} onChange={e => setForm({...form, ngay_di: e.target.value})} className="input-field w-full" />
            </div>
            <div className="col-span-2">
              <label className="label-style">Số phòng *</label>
              <select required value={form.so_phong} onChange={e => setForm({...form, so_phong: e.target.value})} className="input-field w-full" disabled={!isDateValid}>
                <option value="">-- Chọn phòng --</option>
                {availableRooms.map(r => <option key={r.so_phong} value={r.so_phong}>Phòng {r.so_phong}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="label-style">Tổng tiền</label>
              <input type="number" value={form.tong_tien} readOnly className="input-field w-full bg-slate-50" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2">Hủy</button>
            <button type="submit" disabled={submitting} className="px-6 py-2 bg-[#4EB5C3] text-white rounded-xl">Lưu</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={!!detail} onClose={() => setDetail(null)} title="Chi tiết đặt phòng" size="sm">
        {detail && (
          <div className="space-y-2 text-sm">
            <p><span className="font-semibold text-slate-500">Mã ĐP:</span> {detail.ma_booking}</p>
            <p><span className="font-semibold text-slate-500">Khách:</span> {detail.ho_ten_khach}</p>
            <p><span className="font-semibold text-slate-500">Phòng:</span> {detail.so_phong} ({roomCategories.find(c => c.ma_loai_phong === detail.ma_loai_phong)?.ten_loai_phong || detail.ma_loai_phong})</p>
            <p><span className="font-semibold text-slate-500">Tổng tiền:</span> {Number(detail.tong_tien).toLocaleString('vi-VN')} ₫</p>
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={!!deleteId}
        title="Xóa đặt phòng"
        message="Bạn có chắc chắn muốn xóa đặt phòng này không?"
        confirmLabel="Xóa"
        danger
        onConfirm={confirmDelete}
        onClose={() => setDeleteId(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />

      <style jsx>{`
        .label-style { font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 4px; display: block; }
      `}</style>
    </div>
  );
}

export const BookingSearch: React.FC = () => {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-500">Đang tải tìm kiếm...</div>}>
      <BookingSearchLogic />
    </Suspense>
  );
};
