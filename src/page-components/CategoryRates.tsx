'use client';
// src/page-components/CategoryRates.tsx – Danh mục & Giá

import React, { useState, useEffect } from 'react';
import { Edit, Trash2 } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Toast, ToastState } from '@/components/ui/Toast';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { collection, onSnapshot, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const STATUS_OPTIONS = ['Hoạt động', 'Tạm ngưng'];

const COLUMNS = [
  { key: 'ma_loai_phong', label: 'MÃ', render: (v: string) => <span className="font-bold text-[#4EB5C3]">{v}</span> },
  { key: 'ten_loai_phong', label: 'LOẠI PHÒNG', render: (v: string) => <span className="font-semibold text-slate-800">{v}</span> },
  { key: 'mieu_ta',       label: 'MÔ TẢ' },
  { key: 'gia_mac_dinh',  label: 'GIÁ CƠ BẢN',      render: (v: string | number) => <div className="text-right font-semibold text-emerald-600 w-full">{Number(v) > 0 ? `${Number(v).toLocaleString('en-US')} đ` : '-'}</div> },
  { key: 'weekendRate',   label: 'GIÁ CUỐI TUẦN',   render: (v: string | number) => <div className="text-right font-semibold w-full">{Number(v) > 0 ? `${Number(v).toLocaleString('en-US')} đ` : '-'}</div> },
  { key: 'peakRate',      label: 'GIÁ CAO ĐIỂM',    render: (v: string | number) => <div className="text-right font-semibold text-rose-500 w-full">{Number(v) > 0 ? `${Number(v).toLocaleString('en-US')} đ` : '-'}</div> },
  { key: 'maxOccupancy',  label: 'SỨC CHỨA TỐI ĐA', render: (v: number) => <div className="text-center w-full">{v}</div> },
  { key: 'totalRooms',    label: 'SỐ LƯỢNG PHÒNG',  render: (v: number) => <div className="text-center font-bold text-slate-700 w-full">{v}</div> },
  { key: 'status',        label: 'TRẠNG THÁI',      render: (v: string) => (
      <div className="flex justify-start">
        <Badge label={v} variant={v === 'Hoạt động' ? 'success' : 'default'} />
      </div>
    ) 
  },
];

export const CategoryRates: React.FC = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  
  const [form, setForm] = useState({ 
    id: '', 
    name: '', 
    description: '', 
    baseRate: '', 
    weekendRate: '', 
    peakRate: '', 
    maxOccupancy: 2, 
    totalRooms: 1, 
    status: 'Hoạt động',
    images: '',
    areaSqm: '',
    bedType: '',
    view: '',
    amenities: ''
  });

  // 1. Lắng nghe dữ liệu realtime từ Firebase
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'room_categories'), (snap) => {
      const arr: any[] = snap.docs.map(d => ({ 
        id: d.id, 
        ma_loai_phong: d.id, 
        ...d.data() 
      }));

      // Tự động lấp đầy dữ liệu cũ (Auto-migration cho các field bị thiếu)
      arr.forEach((cat) => {
        if (cat.weekendRate === undefined || cat.maxOccupancy === undefined || cat.status === undefined) {
          const baseRateNum = Number(cat.gia_mac_dinh || 0);
          const updates: any = {
            weekendRate: cat.weekendRate || String(baseRateNum * 1.2), // Tăng 20%
            peakRate: cat.peakRate || String(baseRateNum * 1.5),       // Tăng 50%
            maxOccupancy: cat.maxOccupancy || 2,
            totalRooms: cat.totalRooms || 5,
            status: cat.status || 'Hoạt động'
          };
          
          // Tự động sửa lỗi tên "Xem thêm" thành "Phòng Suite"
          if (cat.ten_loai_phong === 'Xem thêm') {
            updates.ten_loai_phong = 'Phòng Suite';
          }

          // Cập nhật ngầm lên Firebase
          setDoc(doc(db, 'room_categories', cat.id), updates, { merge: true });
        }
      });

      // Sort by ID
      arr.sort((a, b) => a.id.localeCompare(b.id));
      setData(arr);
      setLoading(false);
    }, (error) => {
      console.error("Lỗi lấy dữ liệu:", error);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  // 2. Logic nhập liệu tiền tệ (Currency Masking)
  const handleCurrencyChange = (e: React.ChangeEvent<HTMLInputElement>, fieldName: string) => {
    const value = e.target.value;
    // Bỏ tất cả ký tự không phải là số
    const numericValue = value.replace(/\D/g, '');
    // Format lại với dấu phẩy
    const formattedValue = numericValue ? parseInt(numericValue, 10).toLocaleString('en-US') : '';
    
    setForm(prev => ({ ...prev, [fieldName]: formattedValue }));
  };

  // 3. Xử lý Lưu dữ liệu lên Firebase
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.id.trim()) {
      setToast({ type: 'error', message: 'Vui lòng nhập Mã hạng phòng!' });
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      // QUAN TRỌNG: Làm sạch dữ liệu tiền tệ (loại bỏ dấu phẩy) trước khi gửi payload
      // Ép kiểu về chuỗi (string) theo đúng schema của hệ thống (Ví dụ: '700000')
      const cleanBaseRate = form.baseRate.replace(/,/g, '');
      const cleanWeekendRate = form.weekendRate.replace(/,/g, '');
      const cleanPeakRate = form.peakRate.replace(/,/g, '');

      // Ánh xạ sang các trường snake_case chuẩn của Database
      const payload = {
        ma_loai_phong: form.id,
        ten_loai_phong: form.name,
        mieu_ta: form.description,
        gia_mac_dinh: cleanBaseRate,
        // Giữ lại các trường mở rộng
        weekendRate: cleanWeekendRate,
        peakRate: cleanPeakRate,
        maxOccupancy: form.maxOccupancy,
        totalRooms: form.totalRooms,
        status: form.status,
        // Thông tin hiển thị Guest Portal (tùy chọn)
        images: form.images.split('\n').map(s => s.trim()).filter(Boolean),
        area_sqm: form.areaSqm ? Number(form.areaSqm) : undefined,
        bed_type: form.bedType.trim() || undefined,
        view: form.view.trim() || undefined,
        amenities: form.amenities.split(',').map(s => s.trim()).filter(Boolean),
        updatedAt: new Date().toISOString()
      };

      // Dùng setDoc để tạo hoặc ghi đè doc với ID chính là Mã loại phòng (form.id)
      await setDoc(doc(db, 'room_categories', form.id), payload);
      
      setModalOpen(false);
      resetForm();
      setToast({ type: 'success', message: 'Đã lưu hạng phòng.' });
    } catch (error) {
      console.error("Lỗi khi lưu loại phòng:", error);
      setToast({ type: 'error', message: 'Đã xảy ra lỗi khi lưu vào Firebase.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = (id: string) => setDeleteId(id);

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteDoc(doc(db, 'room_categories', deleteId));
      setToast({ type: 'success', message: 'Đã xóa hạng phòng.' });
    } catch (error) {
      console.error("Lỗi khi xóa hạng phòng:", error);
      setToast({ type: 'error', message: 'Xóa hạng phòng thất bại!' });
    } finally {
      setDeleteId(null);
    }
  };

  const handleEdit = (row: any) => {
    setForm({
      id: row.ma_loai_phong || row.id || '',
      name: row.ten_loai_phong || row.name || '',
      description: row.mieu_ta || row.description || '',
      baseRate: row.gia_mac_dinh ? Number(row.gia_mac_dinh).toLocaleString('en-US') : '',
      weekendRate: row.weekendRate ? Number(row.weekendRate).toLocaleString('en-US') : '',
      peakRate: row.peakRate ? Number(row.peakRate).toLocaleString('en-US') : '',
      maxOccupancy: row.maxOccupancy || 2,
      totalRooms: row.totalRooms || 1,
      status: row.status || 'Hoạt động',
      images: (row.images || []).join('\n'),
      areaSqm: row.area_sqm ? String(row.area_sqm) : '',
      bedType: row.bed_type || '',
      view: row.view || '',
      amenities: (row.amenities || []).join(', ')
    });
    setModalOpen(true);
  };

  const resetForm = () => {
    setForm({ 
      id: '', name: '', description: '', 
      baseRate: '', weekendRate: '', peakRate: '', 
      maxOccupancy: 2, totalRooms: 1, status: 'Hoạt động',
      images: '', areaSqm: '', bedType: '', view: '', amenities: ''
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">Danh mục & Giá</h1>
          <p className="text-slate-500 text-sm mt-1">Quản lý các hạng phòng và cấu hình bảng giá tương ứng</p>
        </div>
      </div>

      <DataTable
        title="Danh sách Hạng phòng"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={['ma_loai_phong', 'ten_loai_phong', 'mieu_ta']}
        filterKey="status"
        filterOptions={STATUS_OPTIONS}
        onAdd={() => { resetForm(); setModalOpen(true); }}
        addLabel="Thêm hạng phòng"
        actions={(row) => (
          <div className="flex items-center justify-end gap-1">
            <button 
              onClick={() => handleEdit(row)}
              className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg transition-colors"
            >
              <Edit className="w-4 h-4" />
            </button>
            <button 
              onClick={() => handleDelete(row.id)}
              className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      />

      <Modal 
        isOpen={modalOpen} 
        onClose={() => { setModalOpen(false); resetForm(); }} 
        title={form.id && data.some(d => d.id === form.id) ? "Cập nhật Hạng phòng" : "Thêm hạng phòng mới"} 
        size="lg"
      >
        <form onSubmit={handleSubmit} className="p-0 md:p-2 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Cột 1 */}
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Mã hạng phòng *</label>
                <input 
                  required 
                  value={form.id} 
                  onChange={e => setForm({...form, id: e.target.value.toUpperCase()})} 
                  className="input-field w-full font-bold text-[#4EB5C3] uppercase placeholder:normal-case placeholder:font-normal" 
                  placeholder="VD: STD, SUP, DELUXE" 
                  disabled={data.some(d => d.id === form.id) && form.id !== '' && !form.name /* Disable if editing existing */}
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Tên hạng phòng *</label>
                <input 
                  required 
                  value={form.name} 
                  onChange={e => setForm({...form, name: e.target.value})} 
                  className="input-field w-full" 
                  placeholder="VD: Standard Double" 
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Mô tả</label>
                <textarea 
                  value={form.description} 
                  onChange={e => setForm({...form, description: e.target.value})} 
                  className="input-field w-full resize-none" 
                  rows={4}
                  placeholder="Mô tả ngắn gọn về tiện ích..." 
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Diện tích (m²)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.areaSqm}
                    onChange={e => setForm({ ...form, areaSqm: e.target.value })}
                    className="input-field w-full"
                    placeholder="28"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Loại giường</label>
                  <input
                    value={form.bedType}
                    onChange={e => setForm({ ...form, bedType: e.target.value })}
                    className="input-field w-full"
                    placeholder="1 giường King"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Tầm nhìn</label>
                <input
                  value={form.view}
                  onChange={e => setForm({ ...form, view: e.target.value })}
                  className="input-field w-full"
                  placeholder="Hướng biển"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Tiện ích (cách nhau dấu phẩy)</label>
                <input
                  value={form.amenities}
                  onChange={e => setForm({ ...form, amenities: e.target.value })}
                  className="input-field w-full"
                  placeholder="Wi-Fi, Điều hòa, Minibar"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Ảnh (mỗi dòng 1 URL)</label>
                <textarea
                  value={form.images}
                  onChange={e => setForm({ ...form, images: e.target.value })}
                  className="input-field w-full resize-none"
                  rows={3}
                  placeholder="/images/rooms/std-1.jpg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Sức chứa tối đa</label>
                  <input 
                    type="number" 
                    min={1} 
                    value={form.maxOccupancy} 
                    onChange={e => setForm({...form, maxOccupancy: +e.target.value})} 
                    className="input-field w-full text-center" 
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Số lượng phòng</label>
                  <input 
                    type="number" 
                    min={1} 
                    value={form.totalRooms} 
                    onChange={e => setForm({...form, totalRooms: +e.target.value})} 
                    className="input-field w-full text-center" 
                  />
                </div>
              </div>
            </div>

            {/* Cột 2 */}
            <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Trạng thái *</label>
                <select 
                  required 
                  value={form.status} 
                  onChange={e => setForm({...form, status: e.target.value})} 
                  className="input-field w-full"
                >
                  {STATUS_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </div>

              <div className="pt-2 border-t border-slate-200">
                <p className="text-xs font-bold text-slate-400 mb-3 uppercase tracking-wider">Cấu hình bảng giá (VNĐ)</p>
                
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1 block">Giá cơ bản *</label>
                    <div className="relative">
                      <input 
                        required 
                        type="text" 
                        value={form.baseRate} 
                        onChange={e => handleCurrencyChange(e, 'baseRate')} 
                        className="input-field w-full pl-3 pr-10 font-bold text-emerald-600" 
                        placeholder="700,000" 
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-sm">đ</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1 block">Giá cuối tuần</label>
                    <div className="relative">
                      <input 
                        type="text" 
                        value={form.weekendRate} 
                        onChange={e => handleCurrencyChange(e, 'weekendRate')} 
                        className="input-field w-full pl-3 pr-10 font-semibold" 
                        placeholder="850,000" 
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-sm">đ</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1 block">Giá cao điểm</label>
                    <div className="relative">
                      <input 
                        type="text" 
                        value={form.peakRate} 
                        onChange={e => handleCurrencyChange(e, 'peakRate')} 
                        className="input-field w-full pl-3 pr-10 font-semibold text-rose-500" 
                        placeholder="1,000,000" 
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-sm">đ</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button 
              type="button" 
              onClick={() => { setModalOpen(false); resetForm(); }} 
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-semibold text-slate-500 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors disabled:opacity-50"
            >
              Hủy
            </button>
            <button 
              type="submit" 
              disabled={isSubmitting}
              className="px-6 py-2 bg-[#4EB5C3] text-white rounded-xl text-sm font-bold hover:bg-[#3da4b2] transition-all shadow-lg shadow-cyan-500/20 disabled:opacity-50"
            >
              {isSubmitting ? 'Đang lưu...' : 'Lưu Hạng Phòng'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={!!deleteId}
        title="Xóa hạng phòng"
        message={`Bạn có chắc chắn muốn xóa hạng phòng [${deleteId ?? ''}] không?`}
        confirmLabel="Xóa"
        danger
        onConfirm={confirmDelete}
        onClose={() => setDeleteId(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
};
