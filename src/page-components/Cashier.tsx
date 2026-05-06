'use client';

/**
 * MODULE: THU NGÂN (CASHIER)
 * Chức năng: Xử lý thanh toán, xuất hóa đơn, thời gian thực với Firebase Firestore.
 */

import React, { useState, useEffect } from 'react';
import { Edit, Trash2, Eye } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { db } from '@/lib/firebase';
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

// --- 1. Định nghĩa Interface ---
interface Invoice {
  id: string;
  ma_hd: string;
  ten_khach: string;
  so_phong: string;
  ngay_den: string;
  ngay_di: string;
  tien_phong: number;
  tien_dich_vu: number;
  tong_cong: number;
  hinh_thuc_tt: string;
  trang_thai: string;
  createdAt?: any;
}

const STATUS_OPTIONS = ['Chờ thanh toán', 'Thanh toán một phần', 'Đã thanh toán', 'Đã hủy'];
const PAYMENT_METHODS = ['Tiền mặt', 'Thẻ tín dụng', 'Chuyển khoản', 'Ví điện tử'];

export const Cashier: React.FC = () => {
  const [data, setData] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [form, setForm] = useState({
    ten_khach: '',
    so_phong: '',
    ngay_den: '',
    ngay_di: '',
    tien_phong: 0,
    tien_dich_vu: 0,
    hinh_thuc_tt: 'Tiền mặt',
    trang_thai: 'Chờ thanh toán'
  });

  // --- Lắng nghe dữ liệu thời gian thực ---
  useEffect(() => {
    const q = query(collection(db, "invoices"), orderBy("createdAt", "desc"));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Invoice[];
      
      setData(docs);
      setLoading(false);
    }, (error) => {
      console.error("Lỗi kết nối Firestore:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.ten_khach || !form.so_phong) {
      return alert("Vui lòng nhập đủ các trường có dấu *");
    }

    setSubmitting(true);
    try {
      const tienPhong = Number(form.tien_phong) || 0;
      const tienDichVu = Number(form.tien_dich_vu) || 0;
      const tongCong = tienPhong + tienDichVu;

      const payload = {
        ...form,
        tien_phong: tienPhong,
        tien_dich_vu: tienDichVu,
        tong_cong: tongCong,
      };

      if (isEditing && selectedId) {
        const docRef = doc(db, "invoices", selectedId);
        await updateDoc(docRef, payload);
      } else {
        const randomCode = `HD-${Math.floor(1000 + Math.random() * 9000)}`;
        await addDoc(collection(db, "invoices"), {
          ...payload,
          ma_hd: randomCode,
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
    if (window.confirm("Bạn có chắc chắn muốn xóa hóa đơn này không?")) {
      try {
        await deleteDoc(doc(db, "invoices", id));
      } catch (error) {
        console.error("Lỗi khi xóa:", error);
        alert("Xóa thất bại!");
      }
    }
  };

  const openEditModal = (res: Invoice) => {
    setForm({
      ten_khach: res.ten_khach,
      so_phong: res.so_phong,
      ngay_den: res.ngay_den,
      ngay_di: res.ngay_di,
      tien_phong: res.tien_phong,
      tien_dich_vu: res.tien_dich_vu,
      hinh_thuc_tt: res.hinh_thuc_tt,
      trang_thai: res.trang_thai
    });
    setSelectedId(res.id);
    setIsEditing(true);
    setModalOpen(true);
  };

  const handleView = (res: Invoice) => {
    alert(
      `THÔNG TIN HÓA ĐƠN:\n` +
      `------------------------\n` +
      `• Mã HĐ: ${res.ma_hd}\n` +
      `• Khách hàng: ${res.ten_khach}\n` +
      `• Phòng: ${res.so_phong}\n` +
      `• Thời gian: ${res.ngay_den} đến ${res.ngay_di}\n` +
      `• Tiền phòng: ${res.tien_phong?.toLocaleString('vi-VN')} ₫\n` +
      `• Dịch vụ: ${res.tien_dich_vu?.toLocaleString('vi-VN')} ₫\n` +
      `• Tổng cộng: ${res.tong_cong?.toLocaleString('vi-VN')} ₫\n` +
      `• Hình thức: ${res.hinh_thuc_tt}\n` +
      `• Trạng thái: ${res.trang_thai}`
    );
  };

  const resetForm = () => {
    setForm({ ten_khach: '', so_phong: '', ngay_den: '', ngay_di: '', tien_phong: 0, tien_dich_vu: 0, hinh_thuc_tt: 'Tiền mặt', trang_thai: 'Chờ thanh toán' });
    setIsEditing(false);
    setSelectedId(null);
  };

  const COLUMNS = [
    { key: 'ma_hd', label: 'Mã HĐ', render: (v: string) => <span className="font-bold text-[#4EB5C3] font-mono">{v}</span> },
    { key: 'ten_khach', label: 'Tên khách' },
    { key: 'so_phong',  label: 'Phòng' },
    { key: 'ngay_den',  label: 'Ngày đến' },
    { key: 'ngay_di',   label: 'Ngày đi' },
    { key: 'tien_phong', label: 'Tiền phòng', render: (v: number) => `${(v || 0).toLocaleString('vi-VN')} ₫` },
    { key: 'tien_dich_vu', label: 'Dịch vụ', render: (v: number) => `${(v || 0).toLocaleString('vi-VN')} ₫` },
    { key: 'tong_cong', label: 'Tổng cộng', render: (v: number) => <span className="font-bold text-slate-900">{(v || 0).toLocaleString('vi-VN')} ₫</span> },
    { key: 'hinh_thuc_tt', label: 'Hình thức TT' },
    { key: 'trang_thai', label: 'Trạng thái', render: (v: string) => <Badge label={v} /> },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-[26px] font-bold text-slate-900 tracking-tight">Thu ngân</h1>
          <p className="text-slate-500 text-sm mt-1">Xử lý thanh toán, xuất hóa đơn • Dữ liệu Real-time</p>
        </div>
      </div>

      <DataTable
        title="Danh sách hóa đơn"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={['ma_hd', 'ten_khach', 'so_phong']}
        filterKey="trang_thai"
        filterOptions={STATUS_OPTIONS}
        onAdd={() => { resetForm(); setModalOpen(true); }}
        addLabel="Tạo hóa đơn"
        actions={(row) => (
          <div className="flex items-center gap-1">
            <button onClick={() => handleView(row)} className="p-1.5 hover:bg-blue-50 text-blue-500 rounded-lg transition-colors" title="Xem">
              <Eye className="w-4 h-4" />
            </button>
            <button onClick={() => openEditModal(row)} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg transition-colors" title="Sửa">
              <Edit className="w-4 h-4" />
            </button>
            <button onClick={() => handleDelete(row.id)} className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg transition-colors" title="Xóa">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      />

      <Modal 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        title={isEditing ? "Cập nhật hóa đơn" : "Tạo hóa đơn mới"} 
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Họ tên khách *</label>
              <input required value={form.ten_khach} onChange={e => setForm({...form, ten_khach: e.target.value})} className="input-field w-full" placeholder="Nguyễn Văn A" />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Số phòng *</label>
              <input required value={form.so_phong} onChange={e => setForm({...form, so_phong: e.target.value})} className="input-field w-full" placeholder="101" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Ngày đến</label>
              <input type="date" value={form.ngay_den} onChange={e => setForm({...form, ngay_den: e.target.value})} className="input-field w-full" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Ngày đi</label>
              <input type="date" value={form.ngay_di} onChange={e => setForm({...form, ngay_di: e.target.value})} className="input-field w-full" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Tiền phòng (VNĐ)</label>
              <input type="number" min={0} value={form.tien_phong} onChange={e => setForm({...form, tien_phong: +e.target.value})} className="input-field w-full" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Tiền dịch vụ (VNĐ)</label>
              <input type="number" min={0} value={form.tien_dich_vu} onChange={e => setForm({...form, tien_dich_vu: +e.target.value})} className="input-field w-full" />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Hình thức thanh toán</label>
              <select value={form.hinh_thuc_tt} onChange={e => setForm({...form, hinh_thuc_tt: e.target.value})} className="input-field w-full">
                {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Trạng thái</label>
              <select value={form.trang_thai} onChange={e => setForm({...form, trang_thai: e.target.value})} className="input-field w-full">
                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="col-span-2 bg-slate-50 p-3 rounded-lg flex justify-between items-center border border-slate-100">
              <span className="font-bold text-slate-700">Tổng cộng ước tính:</span>
              <span className="font-bold text-lg text-[#4EB5C3]">{((Number(form.tien_phong) || 0) + (Number(form.tien_dich_vu) || 0)).toLocaleString('vi-VN')} ₫</span>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-5 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors">Đóng</button>
            <button type="submit" disabled={submitting} className="px-6 py-2 bg-[#4EB5C3] text-white rounded-xl text-sm font-bold hover:bg-[#3da4b2] transition-all shadow-lg shadow-cyan-500/20 disabled:opacity-60">
              {submitting ? 'Đang xử lý...' : isEditing ? 'Cập nhật hóa đơn' : 'Tạo hóa đơn'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
