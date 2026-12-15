'use client';
// src/page-components/NightAudit.tsx – Kiểm toán đêm

import React, { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { Toast, ToastState } from '@/components/ui/Toast';
import { collection, onSnapshot, query, orderBy, Timestamp, addDoc, getDocs, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Eye, FileCheck } from 'lucide-react';

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'Hoàn thành': return 'success'; // Màu xanh lá
    case 'Đang xử lý': return 'warning'; // Màu vàng/cam
    default: return 'default';
  }
};

const COLUMNS = [
  { key: 'ma_kt',           label: 'MÃ KT', render: (v: string) => <span className="font-mono font-semibold text-[#4EB5C3]">{v}</span> },
  { key: 'date',            label: 'NGÀY', render: (v: string) => <span className="font-semibold">{v}</span> },
  { key: 'occupiedRooms',   label: 'PHÒNG CÓ KHÁCH', render: (v: number) => <div className="text-center font-semibold">{v || 0}</div> },
  { key: 'arrivalCount',    label: 'ĐẾN', render: (v: number) => <div className="text-center font-medium">{v || 0}</div> },
  { key: 'departureCount',  label: 'ĐI', render: (v: number) => <div className="text-center font-medium">{v || 0}</div> },
  { key: 'noShowCount',     label: 'VẮNG MẶT', render: (v: number) => <div className="text-center text-rose-500 font-medium">{v || 0}</div> },
  { key: 'occupancyRate',   label: 'CÔNG SUẤT', render: (v: number) => <div className="text-right font-bold text-slate-700">{v?.toFixed(1) || 0}%</div> },
  { key: 'revenue',         label: 'DOANH THU', render: (v: number) => <div className="text-right font-bold text-emerald-600">{v?.toLocaleString('vi-VN')} đ</div> },
  { key: 'kiem_toan_vien',  label: 'KIỂM TOÁN VIÊN' },
  { key: 'status',          label: 'TRẠNG THÁI', render: (v: string) => <Badge label={v} variant={getStatusVariant(v)} /> },
];

export const NightAudit: React.FC = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'view'>('create');
  const [calculating, setCalculating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  const [form, setForm] = useState({
    date: '',
    occupiedRooms: 0,
    totalRooms: 0,
    arrivalCount: 0,
    departureCount: 0,
    noShowCount: 0,
    occupancyRate: 0,
    revenue: 0,
    kiem_toan_vien: 'Quản trị viên',
    ghi_chu: '',
    status: 'Hoàn thành'
  });

  useEffect(() => {
    // Sắp xếp giảm dần theo ngày
    const q = query(collection(db, 'night_audits'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const audits = snapshot.docs.map((docSnap, index) => {
        const docData = docSnap.data();
        let dateStr = docData.date;
        if (docData.date instanceof Timestamp) {
          dateStr = docData.date.toDate().toLocaleDateString('vi-VN');
        } else if (docData.createdAt instanceof Timestamp) {
          dateStr = docData.createdAt.toDate().toLocaleDateString('vi-VN');
        }

        return {
          id: docSnap.id,
          ma_kt: docData.ma_kt || `KT${String(index + 1).padStart(4, '0')}`,
          ...docData,
          date: dateStr,
          kiem_toan_vien: docData.kiem_toan_vien || 'Quản trị viên',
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

  const handleOpenCreate = async () => {
    setModalMode('create');
    setCalculating(true);
    setModalOpen(true);
    
    try {
      const today = new Date();
      const todayStr = today.toLocaleDateString('sv').slice(0, 10); // YYYY-MM-DD
      
      // 1. Fetch Rooms to get total physical rooms
      const roomsSnap = await getDocs(collection(db, 'rooms'));
      const totalRooms = roomsSnap.size || 1; // Prevent div by 0

      // 2. Fetch Reservations for stats
      const resSnap = await getDocs(collection(db, 'reservations'));
      let occupied = 0;
      let arrival = 0;
      let departure = 0;
      let noShow = 0;

      resSnap.forEach(doc => {
        const r = doc.data();
        if (r.trang_thai_booking === 'Checked-in') occupied++;
        if (r.trang_thai_booking === 'Completed' && r.ngay_di === todayStr) departure++;
        if (r.trang_thai_booking === 'No-show' || r.trang_thai_booking === 'No Show') noShow++;
        if (r.ngay_den === todayStr && ['Checked-in', 'Đã xác nhận'].includes(r.trang_thai_booking)) arrival++;
      });

      const occupancyRate = (occupied / totalRooms) * 100;

      // 3. Fetch Invoices for Revenue
      // Ghi chú: Cashier.tsx lưu ngày theo chuẩn ISO UTC
      const todayISO = new Date().toISOString().split('T')[0];
      const invSnap = await getDocs(query(collection(db, 'invoices'), where('ngay_thanh_toan', '==', todayISO)));
      let totalRevenue = 0;
      invSnap.forEach(doc => {
        const inv = doc.data();
        totalRevenue += Number(inv.tong_cong || inv.tong_tien_thanh_toan || inv.thuc_thu || 0);
      });

      setForm({
        date: today.toLocaleDateString('vi-VN'),
        occupiedRooms: occupied,
        totalRooms,
        arrivalCount: arrival,
        departureCount: departure,
        noShowCount: noShow,
        occupancyRate,
        revenue: totalRevenue,
        kiem_toan_vien: 'Quản trị viên',
        ghi_chu: '',
        status: 'Hoàn thành'
      });
      
    } catch (err) {
      console.error('Error calculating night audit:', err);
      setToast({ type: 'error', message: 'Có lỗi xảy ra khi tính toán dữ liệu chốt sổ.' });
    } finally {
      setCalculating(false);
    }
  };

  const handleOpenView = (row: any) => {
    setModalMode('view');
    setForm({
      date: row.date || '',
      occupiedRooms: row.occupiedRooms || 0,
      totalRooms: row.totalRooms || 0,
      arrivalCount: row.arrivalCount || 0,
      departureCount: row.departureCount || 0,
      noShowCount: row.noShowCount || 0,
      occupancyRate: row.occupancyRate || 0,
      revenue: row.revenue || 0,
      kiem_toan_vien: row.kiem_toan_vien || '',
      ghi_chu: row.ghi_chu || '',
      status: row.status || 'Hoàn thành'
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modalMode === 'view') {
      setModalOpen(false);
      return;
    }

    setSubmitting(true);
    try {
      const ma_kt = `KT${new Date().getTime().toString().slice(-6)}`;
      await addDoc(collection(db, 'night_audits'), {
        ...form,
        ma_kt,
        dateStr: new Date().toLocaleDateString('sv').slice(0, 10),
        createdAt: Timestamp.now()
      });
      setModalOpen(false);
    } catch (error) {
      console.error("Error saving night audit:", error);
      setToast({ type: 'error', message: 'Không thể lưu báo cáo chốt sổ. Vui lòng thử lại.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">Kiểm toán đêm</h1>
          <p className="text-slate-500 text-sm mt-1">Báo cáo kiểm toán hàng đêm và công suất phòng</p>
        </div>
      </div>

      <DataTable
        title="Lịch sử chốt sổ"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={['ma_kt', 'kiem_toan_vien', 'date']}
        filterKey="status"
        filterOptions={['Hoàn thành', 'Đang xử lý']}
        onAdd={handleOpenCreate}
        addLabel="Tạo báo cáo / Chốt sổ"
        actions={(row) => (
          <div className="flex justify-end pr-2">
            <button 
              onClick={() => handleOpenView(row)} 
              className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg transition-colors flex items-center gap-1"
              title="Xem chi tiết"
            >
              <Eye className="w-4 h-4" />
            </button>
          </div>
        )}
      />

      <Modal 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        title={modalMode === 'create' ? 'Chốt sổ ngày (End of Day)' : 'Chi tiết Báo cáo Chốt sổ'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="bg-slate-50 p-5 rounded-xl space-y-6 border border-slate-200">
          {calculating ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500 gap-3">
              <div className="w-8 h-8 border-4 border-slate-200 border-t-[#4EB5C3] rounded-full animate-spin"></div>
              <p className="text-sm font-semibold animate-pulse">Đang quét hệ thống và tự động tính toán...</p>
            </div>
          ) : (
            <>
              {/* Thông tin chung */}
              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 border-b border-slate-200 pb-2">Thông tin chung</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1.5 block">Ngày kiểm toán</label>
                    <input 
                      type="text" 
                      readOnly 
                      value={form.date} 
                      className="input-field w-full bg-slate-200/50 text-slate-600 font-semibold cursor-not-allowed border-slate-200" 
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1.5 block">Kiểm toán viên</label>
                    <input 
                      type="text" 
                      readOnly 
                      value={form.kiem_toan_vien} 
                      className="input-field w-full bg-slate-200/50 text-slate-600 font-semibold cursor-not-allowed border-slate-200" 
                    />
                  </div>
                </div>
              </div>

              {/* Thống kê doanh thu & phòng */}
              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 border-b border-slate-200 pb-2">Số liệu tự động</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div className="col-span-2 sm:col-span-3">
                    <label className="text-xs font-bold text-slate-500 mb-1.5 block">Tổng Doanh Thu (VNĐ)</label>
                    <input 
                      type="text" 
                      readOnly 
                      value={`${form.revenue.toLocaleString('vi-VN')} đ`} 
                      className="input-field w-full bg-slate-200/50 text-emerald-700 font-black text-lg cursor-not-allowed border-emerald-200" 
                    />
                  </div>
                  
                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1.5 block">Công suất phòng (%)</label>
                    <input 
                      type="text" 
                      readOnly 
                      value={`${form.occupancyRate.toFixed(1)}%`} 
                      className="input-field w-full bg-slate-200/50 text-indigo-700 font-bold cursor-not-allowed border-slate-200" 
                    />
                  </div>
                  
                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1.5 block">Phòng có khách</label>
                    <input 
                      type="text" 
                      readOnly 
                      value={`${form.occupiedRooms} / ${form.totalRooms}`} 
                      className="input-field w-full bg-slate-200/50 text-slate-700 font-bold cursor-not-allowed border-slate-200" 
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1.5 block">Khách đến (Arrival)</label>
                    <input 
                      type="text" 
                      readOnly 
                      value={form.arrivalCount} 
                      className="input-field w-full bg-slate-200/50 text-slate-700 font-bold cursor-not-allowed border-slate-200" 
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1.5 block">Khách đi (Departure)</label>
                    <input 
                      type="text" 
                      readOnly 
                      value={form.departureCount} 
                      className="input-field w-full bg-slate-200/50 text-slate-700 font-bold cursor-not-allowed border-slate-200" 
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1.5 block">Vắng mặt (No-Show)</label>
                    <input 
                      type="text" 
                      readOnly 
                      value={form.noShowCount} 
                      className="input-field w-full bg-rose-50 text-rose-600 font-bold cursor-not-allowed border-rose-200" 
                    />
                  </div>
                </div>
              </div>

              {/* Ghi chú */}
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">Ghi chú chênh lệch tiền mặt (Nếu có)</label>
                <textarea 
                  disabled={modalMode === 'view'}
                  value={form.ghi_chu} 
                  onChange={e => setForm({...form, ghi_chu: e.target.value})} 
                  rows={3} 
                  className="input-field resize-none w-full bg-white border-slate-300 shadow-sm focus:ring-[#4EB5C3] disabled:bg-slate-200/50 disabled:cursor-not-allowed" 
                  placeholder="Nhập ghi chú chênh lệch hoặc các sự cố trong ca làm việc..." 
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                {modalMode === 'view' ? (
                  <button type="button" onClick={() => setModalOpen(false)} className="px-5 py-2 text-sm font-semibold text-slate-500 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors">Đóng</button>
                ) : (
                  <>
                    <button type="button" onClick={() => setModalOpen(false)} className="px-5 py-2 text-sm font-semibold text-slate-500 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors">Hủy</button>
                    <button 
                      type="submit" 
                      disabled={submitting}
                      className="flex items-center gap-2 px-6 py-2 bg-rose-600 text-white rounded-xl text-sm font-bold hover:bg-rose-700 transition-all shadow-lg shadow-rose-600/20 disabled:opacity-70"
                    >
                      <FileCheck className="w-4 h-4" />
                      {submitting ? 'Đang lưu...' : 'Chốt sổ ngày (End of Day)'}
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </form>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
};

