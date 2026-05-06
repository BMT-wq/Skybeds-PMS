'use client';
// src/app/night-audit/page.tsx

import React, { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { collection, onSnapshot, query, orderBy, Timestamp, addDoc } from 'firebase/firestore';

// Ghi chú: Sử dụng '@/lib/firebase' vì thư mục 'src/services' không tồn tại trong cấu trúc hiện tại
import { db } from '@/lib/firebase'; 

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'Hoàn thành': return 'success'; // Màu xanh lá
    case 'Đang xử lý': return 'warning'; // Màu vàng/cam
    default: return 'default';
  }
};

const COLUMNS = [
  { key: 'ma_kt',           label: 'MÃ KT' },
  { key: 'date',            label: 'NGÀY' },
  { key: 'occupiedRooms',   label: 'PHÒNG CÓ KHÁCH' },
  { key: 'totalRooms',      label: 'TỔNG PHÒNG' },
  { key: 'occupancyRate',   label: 'CÔNG SUẤT', render: (v: number) => `${v || 0}%` },
  { key: 'revenue',         label: 'DOANH THU', render: (v: number) => <span className="font-semibold">{v?.toLocaleString('vi-VN')} đ</span> },
  { key: 'arrivalCount',    label: 'ĐẾN' },
  { key: 'departureCount',  label: 'ĐI' },
  { key: 'noShowCount',     label: 'NO-SHOW' },
  { key: 'kiem_toan_vien',  label: 'KIỂM TOÁN VIÊN' },
  { key: 'status',          label: 'TRẠNG THÁI', render: (v: string) => <Badge label={v} variant={getStatusVariant(v)} /> },
];

export default function NightAuditPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  
  // State quản lý form tạo mới
  const [form, setForm] = useState({
    ma_kt: `KT${Date.now().toString().slice(-6)}`,
    occupiedRooms: '',
    totalRooms: '100', // Giá trị mặc định
    revenue: '',
    arrivalCount: '',
    departureCount: '',
    noShowCount: '',
    kiem_toan_vien: '',
    status: 'Hoàn thành'
  });

  // Lắng nghe dữ liệu realtime
  useEffect(() => {
    const q = query(collection(db, 'night_audits'), orderBy('date', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const audits = snapshot.docs.map((docSnap) => {
        const docData = docSnap.data();
        let dateStr = docData.date;
        if (docData.date instanceof Timestamp) {
          dateStr = docData.date.toDate().toLocaleDateString('vi-VN');
        }

        return {
          id: docSnap.id,
          ma_kt: docData.ma_kt || docData.id || docSnap.id,
          ...docData,
          date: dateStr,
          kiem_toan_vien: docData.kiem_toan_vien || docData.auditedBy || '',
        };
      });
      setData(audits);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching night audits:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Xử lý submit form thêm mới
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const occRooms = Number(form.occupiedRooms) || 0;
      const totRooms = Number(form.totalRooms) || 1;
      const rate = Math.round((occRooms / totRooms) * 100);

      await addDoc(collection(db, 'night_audits'), {
        ma_kt: form.ma_kt,
        date: Timestamp.now(), // Ghi nhận ngày giờ tạo tự động
        occupiedRooms: occRooms,
        totalRooms: totRooms,
        occupancyRate: rate,
        revenue: Number(form.revenue) || 0,
        arrivalCount: Number(form.arrivalCount) || 0,
        departureCount: Number(form.departureCount) || 0,
        noShowCount: Number(form.noShowCount) || 0,
        kiem_toan_vien: form.kiem_toan_vien,
        status: form.status
      });
      
      setModalOpen(false);
      // Reset form sau khi thêm thành công với mã KT mới
      setForm({
        ma_kt: `KT${Date.now().toString().slice(-6)}`,
        occupiedRooms: '',
        totalRooms: '100',
        revenue: '',
        arrivalCount: '',
        departureCount: '',
        noShowCount: '',
        kiem_toan_vien: '',
        status: 'Hoàn thành'
      });
    } catch (error) {
      console.error("Error creating night audit:", error);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Kiểm toán đêm</h1>
        <p className="text-slate-500 text-sm mt-1">Báo cáo kiểm toán hàng đêm và công suất phòng</p>
      </div>
      
      <DataTable
        title="Lịch sử kiểm toán"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={['ma_kt', 'kiem_toan_vien']}
        filterKey="status"
        filterOptions={['Hoàn thành', 'Đang xử lý']}
        onAdd={() => setModalOpen(true)}
        addLabel="+ Tạo báo cáo"
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Tạo báo cáo Kiểm toán đêm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Mã Kiểm toán</label>
              <input value={form.ma_kt} readOnly className="input-field w-full bg-slate-50 text-slate-500 cursor-not-allowed" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Kiểm toán viên *</label>
              <input required value={form.kiem_toan_vien} onChange={e => setForm({...form, kiem_toan_vien: e.target.value})} placeholder="Tên nhân viên" className="input-field w-full" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Phòng có khách *</label>
              <input required type="number" min="0" value={form.occupiedRooms} onChange={e => setForm({...form, occupiedRooms: e.target.value})} placeholder="Số lượng" className="input-field w-full" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Tổng số phòng *</label>
              <input required type="number" min="1" value={form.totalRooms} onChange={e => setForm({...form, totalRooms: e.target.value})} className="input-field w-full" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Khách đến</label>
              <input type="number" min="0" value={form.arrivalCount} onChange={e => setForm({...form, arrivalCount: e.target.value})} placeholder="0" className="input-field w-full" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Khách đi</label>
              <input type="number" min="0" value={form.departureCount} onChange={e => setForm({...form, departureCount: e.target.value})} placeholder="0" className="input-field w-full" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">No-show</label>
              <input type="number" min="0" value={form.noShowCount} onChange={e => setForm({...form, noShowCount: e.target.value})} placeholder="0" className="input-field w-full" />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Doanh thu (VNĐ) *</label>
            <input required type="number" min="0" value={form.revenue} onChange={e => setForm({...form, revenue: e.target.value})} placeholder="VD: 25000000" className="input-field w-full" />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Trạng thái</label>
            <select value={form.status} onChange={e => setForm({...form, status: e.target.value})} className="input-field w-full">
              <option value="Hoàn thành">Hoàn thành</option>
              <option value="Đang xử lý">Đang xử lý</option>
            </select>
          </div>
          
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600">Hủy</button>
            <button type="submit" className="px-5 py-2 text-sm bg-[#4EB5C3] text-white rounded-lg hover:bg-[#3da4b2] font-semibold">Lưu báo cáo</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
