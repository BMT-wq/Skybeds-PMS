'use client';

/**
 * MODULE: TÌM KIẾM ĐẶT PHÒNG (BOOKING SEARCH)
 * Chức năng: Tìm kiếm, Lọc, Thêm, Xóa, Sửa đặt phòng thời gian thực với Firebase Firestore.
 * 
 * ⚡ REFACTORED: Đồng bộ schema với Reception (Module 2) — Unified Reservation Model
 *    - Lấy rooms & room_categories từ Firestore (không hardcode)
 *    - Field names thống nhất: ho_ten_khach, ma_booking, ma_loai_phong, trang_thai_booking
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { Edit, Trash2, Eye, Edit3 } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { db } from '@/lib/firebase';
import Decimal from 'decimal.js';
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

export const BookingSearch: React.FC = () => {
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

  // Firestore rooms & room_categories (KHÔNG hardcode)
  const [allRooms, setAllRooms] = useState<Room[]>([]);
  const [roomCategories, setRoomCategories] = useState<RoomCategory[]>([]);

  // Form state – Đồng bộ field names với Reservation interface
  const [form, setForm] = useState({
    ho_ten_khach: '',
    so_dien_thoai: '',
    cccd: '',
    so_phong: '',
    ma_loai_phong: '',  // VD: 'STD', 'DLX', 'SUP'
    ngay_den: '',
    ngay_di: '',
    tong_tien: '',      // String (Decimal)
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
      // Auto-select first category if form is empty
      if (!form.ma_loai_phong && cats.length > 0) {
        setForm(prev => ({ ...prev, ma_loai_phong: cats[0].ma_loai_phong }));
      }
    });
    return () => unsubscribe();
  }, []);

  // --- Lọc phòng khả dụng theo loại phòng và ngày ---
  const availableRooms = useMemo(() => {
    if (!form.ma_loai_phong || !form.ngay_den || !form.ngay_di) return [];
    
    // Chỉ lấy phòng thuộc đúng loại đã chọn
    const roomsOfType = allRooms.filter(r => r.ma_loai_phong === form.ma_loai_phong);
    const start = new Date(form.ngay_den).getTime();
    const end = new Date(form.ngay_di).getTime();
    
    // Tìm phòng bị trùng lịch
    const occupiedRoomNumbers = data.filter(res => {
      if (isEditing && res.id === selectedId) return false;
      if (res.trang_thai_booking === 'Canceled' || res.trang_thai_booking === 'Checked-out') return false;
      
      const resStart = new Date(res.ngay_den).getTime();
      const resEnd = new Date(res.ngay_di).getTime();
      return resStart < end && resEnd > start;
    }).map(res => res.so_phong);
    
    return roomsOfType.filter(room => !occupiedRoomNumbers.includes(room.so_phong));
  }, [form.ma_loai_phong, form.ngay_den, form.ngay_di, data, allRooms, isEditing, selectedId]);

  // Ràng buộc ngày
  const isDateValid = form.ngay_den && form.ngay_di && new Date(form.ngay_di) > new Date(form.ngay_den);

  // Tự động tính tổng tiền dựa trên giá từ room_categories (Hỗ trợ Giá cuối tuần & Giá lễ)
  useEffect(() => {
    if (isDateValid && form.ma_loai_phong && !isEditingTotal) {
      const start = new Date(form.ngay_den).getTime();
      const end = new Date(form.ngay_di).getTime();
      
      const category: any = roomCategories.find(c => c.ma_loai_phong === form.ma_loai_phong);
      if (!category) return;
      
      const basePrice = Number(category.gia_mac_dinh) || 0;
      const weekendPrice = Number(category.weekendRate) || basePrice;
      const peakPrice = Number(category.peakRate) || basePrice;

      let total = new Decimal(0);
      let currentDate = new Date(start);
      
      while (currentDate < new Date(end)) {
        let nightPrice = basePrice;
        
        const dd = currentDate.getDate();
        const mm = currentDate.getMonth() + 1;
        const dateStr = `${dd}/${mm}`;
        
        // Cấu hình các ngày Lễ Tết (Peak days)
        const holidays = ['1/1', '14/2', '8/3', '30/4', '1/5', '2/9', '24/12', '31/12'];
        const dayOfWeek = currentDate.getDay(); // 0: Sun, 1: Mon, ..., 5: Fri, 6: Sat
        
        // Ưu tiên 1: Ngày Lễ
        if (holidays.includes(dateStr)) {
          nightPrice = peakPrice;
        } 
        // Ưu tiên 2: Cuối tuần (Thứ 6, Thứ 7)
        else if (dayOfWeek === 5 || dayOfWeek === 6) { 
          nightPrice = weekendPrice;
        }
        
        total = total.plus(nightPrice);
        
        // Sang ngày tiếp theo
        currentDate.setDate(currentDate.getDate() + 1);
      }
      
      setForm(prev => ({ ...prev, tong_tien: total.toString() }));
    }
  }, [form.ngay_den, form.ngay_di, form.ma_loai_phong, isEditingTotal, isDateValid, roomCategories]);

  // Reset số phòng khi không còn khả dụng
  useEffect(() => {
    if (form.so_phong && availableRooms.length > 0 && !availableRooms.find(r => r.so_phong === form.so_phong)) {
      setForm(prev => ({ ...prev, so_phong: '' }));
    }
  }, [availableRooms, form.so_phong]);

  // --- Xử lý Submit ---
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.ho_ten_khach || !form.so_dien_thoai || !form.cccd || !form.so_phong) {
      return alert("Vui lòng nhập đủ các trường bắt buộc (*)");
    }

    if (!isDateValid) {
      return alert("Ngày đi phải lớn hơn ngày đến!");
    }

    setSubmitting(true);
    try {
      // Payload thống nhất với Reservation interface
      const payload = {
        ho_ten_khach: form.ho_ten_khach,
        so_dien_thoai: form.so_dien_thoai,
        cccd: form.cccd,
        so_phong: form.so_phong,
        ma_loai_phong: form.ma_loai_phong,
        ngay_den: form.ngay_den,
        ngay_di: form.ngay_di,
        tong_tien: form.tong_tien,           // String (Decimal)
        tien_coc: form.tien_coc || '0',      // String (Decimal)
        trang_thai_booking: form.trang_thai_booking,
      };

      if (isEditing && selectedId) {
        const docRef = doc(db, "reservations", selectedId);
        await updateDoc(docRef, payload);
      } else {
        const randomCode = `BK-${Math.floor(1000 + Math.random() * 9000)}`;
        await addDoc(collection(db, "reservations"), {
          ...payload,
          ma_booking: randomCode,
          createdAt: Timestamp.now()
        });
      }

      setModalOpen(false);
      resetForm();
    } catch (error) {
      console.error("Lỗi khi lưu dữ liệu:", error);
      alert('Không thể lưu thông tin. Vui lòng thử lại!'); 
    } finally { 
      setSubmitting(false); 
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Bạn có chắc chắn muốn xóa đặt phòng này không? Hành động này không thể hoàn tác.")) {
      try {
        await deleteDoc(doc(db, "reservations", id));
      } catch (error) {
        console.error("Lỗi khi xóa:", error);
        alert("Xóa thất bại!");
      }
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

  const handleView = (res: Reservation) => {
    const catName = roomCategories.find(c => c.ma_loai_phong === res.ma_loai_phong)?.ten_loai_phong || res.ma_loai_phong;
    alert(
      `THÔNG TIN CHI TIẾT:\n` +
      `------------------------\n` +
      `• Mã ĐP: ${res.ma_booking}\n` +
      `• Khách hàng: ${res.ho_ten_khach}\n` +
      `• SĐT: ${res.so_dien_thoai || '—'} | CCCD: ${res.cccd || '—'}\n` +
      `• Phòng: ${res.so_phong} (${catName})\n` +
      `• Thời gian: ${res.ngay_den} đến ${res.ngay_di}\n` +
      `• Trạng thái: ${res.trang_thai_booking}\n` +
      `• Tổng tiền: ${Number(res.tong_tien).toLocaleString('vi-VN')} ₫`
    );
  };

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

  // --- Cấu hình cột DataTable ---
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
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-[26px] font-bold text-slate-900 tracking-tight">Tìm kiếm đặt phòng</h1>
          <p className="text-slate-500 text-sm mt-1">Quản lý hệ thống Skybeds PMS • Dữ liệu Real-time • Unified Model</p>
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
            <button onClick={() => handleView(row)} className="p-1.5 hover:bg-blue-50 text-blue-500 rounded-lg transition-colors" title="Xem chi tiết">
              <Eye className="w-4 h-4" />
            </button>
            <button onClick={() => openEditModal(row)} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg transition-colors" title="Chỉnh sửa">
              <Edit className="w-4 h-4" />
            </button>
            <button onClick={() => handleDelete(row.id)} className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg transition-colors" title="Hủy phòng">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      />

      {/* Modal Form */}
      <Modal 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        title={isEditing ? "Cập nhật đặt phòng" : "Tạo đặt phòng mới"} 
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Họ tên khách *</label>
              <input required value={form.ho_ten_khach} onChange={e => setForm({...form, ho_ten_khach: e.target.value})} className="input-field w-full" placeholder="Nguyễn Văn A" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Số điện thoại *</label>
              <input required type="tel" value={form.so_dien_thoai} onChange={e => setForm({...form, so_dien_thoai: e.target.value})} className="input-field w-full" placeholder="0987654321" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">CCCD/Passport *</label>
              <input required type="text" value={form.cccd} onChange={e => setForm({...form, cccd: e.target.value})} className="input-field w-full" placeholder="0123456789" />
            </div>
            
            {/* Loại phòng – từ Firestore room_categories */}
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Hạng phòng</label>
              <select 
                value={form.ma_loai_phong} 
                onChange={e => setForm({...form, ma_loai_phong: e.target.value, so_phong: ''})} 
                className="input-field w-full"
              >
                {roomCategories.length === 0 && <option value="">Đang tải...</option>}
                {roomCategories.map(cat => (
                  <option key={cat.ma_loai_phong} value={cat.ma_loai_phong}>
                    {cat.ten_loai_phong} ({cat.ma_loai_phong})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Trạng thái</label>
              <select value={form.trang_thai_booking} onChange={e => setForm({...form, trang_thai_booking: e.target.value})} className="input-field w-full">
                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Ngày đến *</label>
              <input required type="date" value={form.ngay_den} onChange={e => setForm({...form, ngay_den: e.target.value})} className="input-field w-full" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Ngày đi *</label>
              <input required type="date" value={form.ngay_di} onChange={e => setForm({...form, ngay_di: e.target.value})} className="input-field w-full" />
              {!isDateValid && form.ngay_di && (
                <p className="text-xs text-red-500 mt-1 font-medium">Ngày đi phải lớn hơn ngày đến</p>
              )}
            </div>

            {/* Số phòng – từ Firestore rooms (lọc theo loại) */}
            <div className="col-span-2">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Số phòng (Khả dụng) *</label>
              <select 
                required 
                value={form.so_phong} 
                onChange={e => setForm({...form, so_phong: e.target.value})} 
                className="input-field w-full disabled:bg-slate-100 disabled:opacity-70"
                disabled={!isDateValid || !form.ma_loai_phong}
              >
                <option value="" disabled>-- Chọn phòng trống --</option>
                {availableRooms.map(r => (
                  <option key={r.so_phong} value={r.so_phong}>Phòng {r.so_phong} — {r.ma_loai_phong}</option>
                ))}
              </select>
              {isDateValid && availableRooms.length === 0 && (
                <p className="text-xs text-orange-500 mt-1 font-medium">Không có phòng trống cho hạng và khoảng thời gian này!</p>
              )}
            </div>

            <div className="col-span-2">
              <div className="flex justify-between items-end mb-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Tổng tiền thanh toán (VNĐ)</label>
                <button 
                  type="button" 
                  onClick={() => setIsEditingTotal(!isEditingTotal)}
                  className="flex items-center gap-1 text-xs text-[#4EB5C3] font-semibold hover:text-[#3da4b2] transition-colors"
                >
                  <Edit3 className="w-3 h-3" />
                  {isEditingTotal ? 'Tự động tính' : 'Chỉnh sửa (Phụ thu)'}
                </button>
              </div>
              <input 
                type="number" 
                value={form.tong_tien} 
                onChange={e => setForm({...form, tong_tien: e.target.value})} 
                className={`input-field w-full font-bold text-lg ${!isEditingTotal ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-white text-slate-900 border-[#4EB5C3]/50 focus:ring-[#4EB5C3]/20'}`} 
                placeholder="0" 
                readOnly={!isEditingTotal}
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-5 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors">Đóng</button>
            <button 
              type="submit" 
              disabled={submitting || !isDateValid} 
              className="px-6 py-2 bg-[#4EB5C3] text-white rounded-xl text-sm font-bold hover:bg-[#3da4b2] transition-all shadow-lg shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? 'Đang xử lý...' : isEditing ? 'Cập nhật ngay' : 'Lưu đặt phòng'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
