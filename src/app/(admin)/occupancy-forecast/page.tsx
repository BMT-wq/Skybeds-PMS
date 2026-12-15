'use client';
// src/app/occupancy-forecast/page.tsx

import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, orderBy, Timestamp, addDoc, getDocs, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { Toast, ToastState } from '@/components/ui/Toast';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Trash2, TrendingUp } from 'lucide-react';
import { ComposedChart, Area, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const TOTAL_ROOMS = 50;

const COLUMNS = [
  { key: 'ngay', label: 'NGÀY', render: (v: string) => <span className="font-semibold text-slate-700">{v}</span> },
  { key: 'dp_xac_nhan', label: 'ĐP XÁC NHẬN', render: (v: number) => <div className="text-center font-medium">{v || 0}</div> },
  { key: 'du_kien_den', label: 'DỰ KIẾN ĐẾN', render: (v: number) => <div className="text-center font-medium">{v || 0}</div> },
  { key: 'du_kien_di', label: 'DỰ KIẾN ĐI', render: (v: number) => <div className="text-center font-medium">{v || 0}</div> },
  { key: 'cong_suat_du_bao', label: 'CÔNG SUẤT DỰ BÁO', render: (v: number) => <div className="text-right font-bold text-[#8b5cf6]">{v ?? 0}%</div> },
  { key: 'doanh_thu_du_bao', label: 'DOANH THU DỰ BÁO', render: (v: number) => <div className="text-right font-bold text-[#10b981]">{v?.toLocaleString('vi-VN')} đ</div> },
];

export default function OccupancyForecastPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ type: 'day'; rowId: string } | { type: 'report' } | null>(null);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    startDate: new Date().toISOString().split('T')[0],
    cycle: 7,
  });

  // Lấy danh sách các báo cáo dự báo đã lưu
  useEffect(() => {
    const q = query(collection(db, 'forecasts'), orderBy('ngay_tao', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const reps = snapshot.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() }));
      setReports(reps);
      setIsLoading(false);
      
      // Auto select the latest report if none selected
      if (reps.length > 0 && !selectedReportId) {
        setSelectedReportId(reps[0].id);
      }
    }, (error) => {
      console.error("Lỗi tải báo cáo:", error);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [selectedReportId]);

  const selectedReport = reports.find(r => r.id === selectedReportId);
  const tableData = selectedReport ? selectedReport.data : [];

  const handleCreateForecast = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const { startDate, cycle } = form;
      const reservationsRef = collection(db, 'reservations');
      const snapshot = await getDocs(reservationsRef);
      const dataArray: any[] = [];

      for (let i = 0; i < cycle; i++) {
        const d = new Date(startDate);
        d.setDate(d.getDate() + i);
        const selectedDate = d.toISOString().split('T')[0];
        const selectedTimestamp = d.getTime();

        let confirmedRooms = 0;
        let tentativeRooms = 0;
        let expectedArrivals = 0;
        let expectedDepartures = 0;
        let forecastRevenue = 0;
        let totalOccupied = 0;

        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.trang_thai === 'Đã hủy') return;
          
          const checkInDate = data.ngay_den;
          const checkOutDate = data.ngay_di;
          if (!checkInDate || !checkOutDate) return;

          const checkInTimestamp = new Date(checkInDate).getTime();
          const checkOutTimestamp = new Date(checkOutDate).getTime();

          if (checkInDate === selectedDate) expectedArrivals++;
          if (checkOutDate === selectedDate) expectedDepartures++;

          // Phòng có khách nếu checkIn <= selectedDate < checkOut
          if (checkInTimestamp <= selectedTimestamp && checkOutTimestamp > selectedTimestamp) {
            totalOccupied++;
            if (data.trang_thai === 'Chờ xử lý') {
              tentativeRooms++;
            } else {
              confirmedRooms++;
            }
            const totalAmount = Number(data.tong_tien) || 0;
            const totalNights = Math.round((checkOutTimestamp - checkInTimestamp) / (1000 * 60 * 60 * 24)) || 1;
            forecastRevenue += totalAmount / totalNights;
          }
        });

        const occupancyRate = totalOccupied > 0 ? Math.round((totalOccupied / TOTAL_ROOMS) * 100) : 0;
        
        dataArray.push({
          row_id: `day_${d.getTime()}`,
          ngay: d.toLocaleDateString('vi-VN').slice(0, 5), // Hiển thị kiểu DD/MM cho gọn
          dp_xac_nhan: confirmedRooms,
          dp_tam_thoi: tentativeRooms,
          du_kien_den: expectedArrivals,
          du_kien_di: expectedDepartures,
          cong_suat_du_bao: occupancyRate,
          doanh_thu_du_bao: Math.round(forecastRevenue),
        });
      }

      // Lưu toàn bộ mảng vào collection forecasts
      const newRecord = {
        ma_du_bao: `FC${Date.now().toString().slice(-5)}`,
        ngay_tao: Timestamp.now(),
        startDate,
        cycle,
        data: dataArray,
      };

      const docRef = await addDoc(collection(db, 'forecasts'), newRecord);
      setSelectedReportId(docRef.id);
      setIsModalOpen(false);
    } catch (err) {
      console.error('Lỗi khi tạo dự báo:', err);
      setToast({ type: 'error', message: 'Có lỗi xảy ra khi tạo dự báo!' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteDay = (row_id: string) => {
    if (!selectedReport) return;
    setConfirmAction({ type: 'day', rowId: row_id });
  };

  const handleDeleteReport = () => {
    if (!selectedReportId) return;
    setConfirmAction({ type: 'report' });
  };

  const confirmForecastAction = async () => {
    if (!confirmAction) return;
    const action = confirmAction;
    setConfirmAction(null);
    try {
      if (action.type === 'day') {
        if (!selectedReport) return;
        const newData = selectedReport.data.filter((d: any) => d.row_id !== action.rowId);
        await updateDoc(doc(db, 'forecasts', selectedReport.id), { data: newData });
        setToast({ type: 'success', message: 'Đã xóa bản ghi ngày khỏi dự báo.' });
      } else {
        if (!selectedReportId) return;
        await deleteDoc(doc(db, 'forecasts', selectedReportId));
        setSelectedReportId('');
        setToast({ type: 'success', message: 'Đã xóa báo cáo dự báo.' });
      }
    } catch (err) {
      console.error(err);
      setToast({ type: 'error', message: 'Thao tác thất bại. Vui lòng thử lại!' });
    }
  };

  // Custom Toolbar cho DataTable
  const ToolbarFilter = (
    <div className="flex items-center gap-3">
      <select
        value={selectedReportId}
        onChange={(e) => setSelectedReportId(e.target.value)}
        className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#4EB5C3]/20 font-semibold text-slate-700 min-w-[250px]"
      >
        <option value="" disabled>-- Chọn kỳ dự báo đã lưu --</option>
        {reports.map(r => (
          <option key={r.id} value={r.id}>
            {r.ma_du_bao} (Chu kỳ {r.cycle} ngày) - Tạo lúc {r.ngay_tao?.toDate().toLocaleDateString('vi-VN')}
          </option>
        ))}
      </select>
      
      {selectedReportId && (
        <button 
          onClick={handleDeleteReport}
          className="text-xs font-bold text-rose-500 hover:text-rose-600 underline underline-offset-2"
        >
          Xóa báo cáo này
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[26px] font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <TrendingUp className="w-7 h-7 text-[#4EB5C3]" />
            Dự báo công suất
          </h1>
          <p className="text-slate-500 text-sm mt-1">Phân tích biểu đồ và dữ liệu tự động thuật toán</p>
        </div>
      </div>

      {/* Biểu đồ Recharts */}
      {selectedReport && tableData.length > 0 && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="text-sm font-bold text-slate-700 mb-6 uppercase tracking-wider">
            Biểu đồ tương quan Công suất & Doanh thu - MÃ: {selectedReport.ma_du_bao}
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={tableData} margin={{ top: 5, right: 0, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="ngay" axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#64748b'}} dy={10} />
              <YAxis yAxisId="left" orientation="left" stroke="#8b5cf6" axisLine={false} tickLine={false} tick={{fontSize: 12}} dx={-10} tickFormatter={(val) => `${val}%`} />
              <YAxis yAxisId="right" orientation="right" stroke="#10b981" axisLine={false} tickLine={false} tick={{fontSize: 12}} dx={10} tickFormatter={(val) => `${(val / 1000000).toFixed(1)}M`} />
              <Tooltip 
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)' }}
                formatter={(value: any, name: string) => [
                  name === 'Doanh thu (VNĐ)' ? `${value.toLocaleString('vi-VN')} đ` : `${value}%`, 
                  name
                ]}
              />
              <Legend wrapperStyle={{ paddingTop: '20px' }} />
              
              <Bar yAxisId="right" dataKey="doanh_thu_du_bao" name="Doanh thu (VNĐ)" fill="#10b981" radius={[4, 4, 0, 0]} barSize={35} />
              <Area yAxisId="left" type="monotone" dataKey="cong_suat_du_bao" name="Công suất (%)" fill="#8b5cf6" fillOpacity={0.15} stroke="#8b5cf6" strokeWidth={4} activeDot={{ r: 6, fill: '#8b5cf6', stroke: '#fff', strokeWidth: 2 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Bảng dữ liệu */}
      <DataTable
        title="Chi tiết chu kỳ dự báo"
        columns={COLUMNS}
        data={tableData}
        loading={isLoading}
        searchKeys={[]} // Ẩn ô search mặc định
        toolbarChildren={ToolbarFilter}
        onAdd={() => setIsModalOpen(true)}
        addLabel="Tạo dự báo mới"
        actions={(row) => (
          <div className="flex justify-end pr-2">
            <button 
              onClick={() => handleDeleteDay(row.row_id)} 
              className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-500 rounded-lg transition-colors"
              title="Xóa ngày dự báo"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      />

      {/* Modal tạo dự báo mới */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Tạo dự báo công suất mới" size="md">
        <form onSubmit={handleCreateForecast} className="p-2 space-y-5">
          <div>
            <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">
              Ngày bắt đầu dự báo *
            </label>
            <input
              required
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="input-field w-full font-semibold text-slate-700"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">
              Chu kỳ dự báo *
            </label>
            <select
              required
              value={form.cycle}
              onChange={(e) => setForm({ ...form, cycle: Number(e.target.value) })}
              className="input-field w-full font-semibold text-[#4EB5C3]"
            >
              <option value={7}>7 ngày tới</option>
              <option value={14}>14 ngày tới</option>
              <option value={30}>30 ngày tới</option>
            </select>
            <p className="text-xs text-slate-400 mt-2">Hệ thống sẽ tự động quét cơ sở dữ liệu và nội suy biểu đồ dựa trên số kỳ bạn chọn.</p>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-semibold text-slate-500 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2 bg-[#4EB5C3] text-white rounded-xl text-sm font-bold hover:bg-[#3da4b2] transition-all shadow-lg shadow-cyan-500/20 flex items-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  Đang khởi tạo...
                </>
              ) : (
                'Tạo dự báo'
              )}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={!!confirmAction}
        title={confirmAction?.type === 'report' ? 'Xóa báo cáo dự báo' : 'Xóa bản ghi ngày'}
        message={confirmAction?.type === 'report'
          ? 'Bạn có chắc chắn muốn xóa toàn bộ báo cáo dự báo này?'
          : 'Bạn có muốn xóa bản ghi ngày này khỏi dự báo?'}
        confirmLabel="Xóa"
        danger
        onConfirm={confirmForecastAction}
        onClose={() => setConfirmAction(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
