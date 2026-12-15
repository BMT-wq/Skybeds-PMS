'use client';
// src/page-components/Reports.tsx – Báo cáo & Phân tích

import React, { useState, useEffect } from 'react';
import { FileText, Download, TrendingUp, Users, BedDouble, DollarSign, Trash2, Eye } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Toast, ToastState } from '@/components/ui/Toast';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { collection, onSnapshot, query, orderBy, Timestamp, doc, deleteDoc, getDocs, addDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const REPORT_TYPES = ['Doanh thu', 'Công suất', 'Nhân sự', 'Kiểm toán'];
const TOTAL_ROOMS = 50;

const COLUMNS = [
  { key: 'ma_bc',           label: 'MÃ BÁO CÁO', render: (v: string) => <span className="font-bold text-[#4EB5C3]">{v}</span> },
  { key: 'loai',            label: 'LOẠI' },
  { key: 'ky_bao_cao',      label: 'KỲ BÁO CÁO' },
  { key: 'tong_doanh_thu',  label: 'TỔNG DOANH THU', render: (v: number) => <div className="text-right font-semibold text-emerald-600 w-full">{v > 0 ? `${v.toLocaleString('vi-VN')} đ` : '0 đ'}</div> },
  { key: 'cong_suat_tb',    label: 'CÔNG SUẤT TB', render: (v: number) => <div className="text-right font-semibold w-full">{v || 0}%</div> },
  { key: 'luot_khach',      label: 'LƯỢT KHÁCH', render: (v: number) => <div className="text-center font-medium w-full">{v > 0 ? v : '0'}</div> },
  { key: 'ngay_tao',        label: 'NGÀY TẠO' },
  { key: 'trang_thai',      label: 'TRẠNG THÁI', render: (v: string) => {
      let variant: 'success' | 'warning' | 'default' = 'default';
      if (v === 'Đã hoàn thành') variant = 'success';
      if (v === 'Đang xử lý') variant = 'warning';
      return <Badge label={v} variant={variant} />;
    } 
  },
];

const KpiCard = ({ icon: Icon, label, value, sub, color, loading }: any) => (
  <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow">
    <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
      <Icon className="w-6 h-6 text-white" />
    </div>
    <div>
      <p className="text-slate-500 text-xs font-medium uppercase tracking-wider">{label}</p>
      {loading ? (
        <div className="h-6 w-24 bg-slate-200 animate-pulse mt-1 rounded"></div>
      ) : (
        <p className="text-xl font-bold text-slate-900 mt-0.5">{value}</p>
      )}
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
    </div>
  </div>
);

export const Reports: React.FC = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  
  // State màn hình chính
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  
  const [statsLoading, setStatsLoading] = useState(true);
  const [dashboardStats, setDashboardStats] = useState({
    tong_doanh_thu: 0,
    luot_khach: 0,
    cong_suat_tb: 0,
    revenueChartData: [] as any[],
    occupancyChartData: [] as any[]
  });

  // State Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ loai: 'Doanh thu' });
  const [modalMonth, setModalMonth] = useState(selectedMonth);
  const [isCalculating, setIsCalculating] = useState(false);
  const [modalStats, setModalStats] = useState({ tong_doanh_thu: 0, luot_khach: 0, cong_suat_tb: 0 });

  // Hàm tính toán dữ liệu
  const calculateStatsForMonth = async (monthStr: string) => {
    const invoicesSnap = await getDocs(collection(db, 'invoices'));
    const reservationsSnap = await getDocs(collection(db, 'reservations'));

    let totalRevenue = 0;
    let totalGuests = 0;
    let occupiedRooms = 0;

    const revenueByDayMap: Record<string, number> = {};
    const [year, month] = monthStr.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    
    for (let i = 1; i <= daysInMonth; i++) {
      const d = `${year}-${String(month).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      revenueByDayMap[d] = 0;
    }

    invoicesSnap.forEach(doc => {
      const data = doc.data();
      if (data.trang_thai === 'Đã thanh toán') {
        const date = data.ngay_thanh_toan;
        if (date && date.startsWith(monthStr)) {
          const amt = Number(data.tong_cong) || 0;
          totalRevenue += amt;
          if (revenueByDayMap[date] !== undefined) {
            revenueByDayMap[date] += amt;
          }
        }
      }
    });

    reservationsSnap.forEach(doc => {
      const data = doc.data();
      const date = data.ngay_den || (data.createdAt?.toDate ? data.createdAt.toDate().toISOString().split('T')[0] : '');
      if (date && date.startsWith(monthStr)) {
        totalGuests++;
        if (data.trang_thai === 'Đã nhận phòng' || data.trang_thai_booking === 'Checked-in') {
          occupiedRooms++;
        }
      }
    });

    // Công thức KPI: đảm bảo có 1 khách là 2%, không ra 0
    const cong_suat_tb = Math.round((occupiedRooms / TOTAL_ROOMS) * 100);

    const revenueChartData = Object.keys(revenueByDayMap).sort().map(date => ({
      ngay: date.split('-').slice(1).reverse().join('/'),
      doanh_thu: revenueByDayMap[date]
    }));

    const occupancyChartData = [
      { name: 'Đã bán', value: cong_suat_tb },
      { name: 'Phòng trống', value: Math.max(0, 100 - cong_suat_tb) }
    ];

    return {
      tong_doanh_thu: totalRevenue,
      luot_khach: totalGuests,
      cong_suat_tb,
      revenueChartData,
      occupancyChartData
    };
  };

  // 1. Fetch Stats Màn hình chính khi đổi tháng
  useEffect(() => {
    const fetchDashboard = async () => {
      setStatsLoading(true);
      try {
        const res = await calculateStatsForMonth(selectedMonth);
        setDashboardStats(res);
      } catch (error) {
        console.error("Lỗi khi load chỉ số:", error);
      } finally {
        setStatsLoading(false);
      }
    };
    fetchDashboard();
  }, [selectedMonth]);

  // 2. Fetch danh sách báo cáo đã lưu
  useEffect(() => {
    const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const reportsData = snapshot.docs.map(docSnap => {
        const d = docSnap.data();
        let ngayTao = '';
        if (d.createdAt instanceof Timestamp) {
          ngayTao = d.createdAt.toDate().toLocaleDateString('vi-VN');
        }
        return { id: docSnap.id, ngay_tao: ngayTao, ...d };
      });
      setData(reportsData);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 3. Hiệu ứng UX Modal khi đổi tháng
  useEffect(() => {
    if (modalOpen) {
      let isMounted = true;
      setIsCalculating(true);
      
      Promise.all([
        calculateStatsForMonth(modalMonth),
        new Promise(resolve => setTimeout(resolve, 500)) // Force delay 500ms for UX
      ]).then(([res]) => {
        if (isMounted) {
          setModalStats(res);
          setIsCalculating(false);
        }
      });
      
      return () => { isMounted = false; };
    }
  }, [modalMonth, modalOpen]);

  const handleCreateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const [year, month] = modalMonth.split('-');
      const newRecord = {
        ma_bc: `REP${Date.now().toString().slice(-6)}`,
        loai: form.loai,
        ky_bao_cao: `Tháng ${month}/${year}`,
        tong_doanh_thu: modalStats.tong_doanh_thu,
        cong_suat_tb: modalStats.cong_suat_tb,
        luot_khach: modalStats.luot_khach,
        trang_thai: 'Đã hoàn thành',
        createdAt: Timestamp.now()
      };
      await addDoc(collection(db, 'reports'), newRecord);
      setModalOpen(false);
      setToast({ type: 'success', message: 'Đã lưu báo cáo.' });
    } catch (error) {
      setToast({ type: 'error', message: 'Đã xảy ra lỗi khi lưu báo cáo.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (id: string) => setDeleteId(id);

  const confirmDelete = async () => {
    if (!deleteId) return;
    const id = deleteId;
    setDeleteId(null);
    try {
      await deleteDoc(doc(db, 'reports', id));
      setToast({ type: 'success', message: 'Đã xóa báo cáo.' });
    } catch (error) {
      console.error(error);
      setToast({ type: 'error', message: 'Xóa báo cáo thất bại!' });
    }
  };

  const handleExport = () => {
    const headers = 'Mã,Loại,Kỳ báo cáo,Tổng doanh thu,Công suất TB,Lượt khách,Ngày tạo,Trạng thái\n';
    const rows = data.map(r =>
      `${r.ma_bc},${r.loai},${r.ky_bao_cao},${r.tong_doanh_thu},${r.cong_suat_tb}%,${r.luot_khach},${r.ngay_tao},${r.trang_thai}`
    ).join('\n');
    const blob = new Blob(['\ufeff' + headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'skybeds_reports.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const ToolbarFilter = (
    <div className="flex items-center gap-3">
      <input 
        type="month" 
        value={selectedMonth}
        onChange={(e) => setSelectedMonth(e.target.value)}
        className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#4EB5C3]/20 font-semibold text-slate-700"
      />
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900">Báo cáo & Phân tích</h1>
          <p className="text-slate-500 text-sm mt-1">Tổng hợp dữ liệu vận hành và tài chính khách sạn</p>
        </div>
        <div className="flex flex-wrap gap-3 items-center w-full md:w-auto">
          <div className="flex-1 md:flex-initial">
            <input 
              type="month" 
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="input-field shadow-sm bg-white"
            />
          </div>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm"
          >
            <Download className="w-4 h-4" />
            Xuất CSV
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard 
          icon={DollarSign}  
          label="Tổng doanh thu" 
          value={`${dashboardStats.tong_doanh_thu.toLocaleString('vi-VN')} đ`} 
          color="bg-emerald-500" 
          loading={statsLoading}
        />
        <KpiCard 
          icon={Users}       
          label="Tổng lượt khách"          
          value={dashboardStats.luot_khach}  
          color="bg-blue-500" 
          loading={statsLoading}
        />
        <KpiCard 
          icon={BedDouble}   
          label="Công suất TB"   
          value={`${dashboardStats.cong_suat_tb}%`}                    
          sub="Trên tổng số 50 phòng" 
          color="bg-[#4EB5C3]" 
          loading={statsLoading}
        />
        <KpiCard 
          icon={TrendingUp}  
          label="Tăng trưởng"    
          value="N/A"                   
          sub="Sẽ cập nhật" 
          color="bg-orange-500" 
          loading={statsLoading}
        />
      </div>

      {/* Biểu đồ Recharts */}
      {!statsLoading && dashboardStats.revenueChartData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="text-sm font-bold text-slate-700 mb-6 uppercase tracking-wider">Doanh thu theo ngày</h3>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={dashboardStats.revenueChartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="ngay" tick={{fontSize: 12, fill: '#64748b'}} axisLine={false} tickLine={false} dy={10} />
                <YAxis tickFormatter={(v) => `${(v/1000000).toFixed(1)}M`} tick={{fontSize: 12, fill: '#64748b'}} axisLine={false} tickLine={false} dx={-10} />
                <Tooltip 
                  formatter={(value: number) => [`${value.toLocaleString('vi-VN')} đ`, 'Doanh thu']}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)' }}
                />
                <Bar dataKey="doanh_thu" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col">
            <h3 className="text-sm font-bold text-slate-700 mb-2 uppercase tracking-wider">Tỷ lệ lấp đầy (Occupancy)</h3>
            <div className="flex-1 min-h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie 
                    data={dashboardStats.occupancyChartData} 
                    dataKey="value" 
                    nameKey="name" 
                    cx="50%" 
                    cy="50%" 
                    innerRadius={80} 
                    outerRadius={110} 
                    paddingAngle={5}
                  >
                    <Cell fill="#8b5cf6" />
                    <Cell fill="#e2e8f0" />
                  </Pie>
                  <Tooltip formatter={(v) => `${v}%`} contentStyle={{ borderRadius: '12px', border: 'none' }} />
                  <Legend verticalAlign="bottom" />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* DataTable */}
      <DataTable
        title="Danh sách báo cáo lưu trữ"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={[]} 
        filterKey="loai"
        filterOptions={REPORT_TYPES}
        onAdd={() => {
          setModalMonth(selectedMonth);
          setModalOpen(true);
        }}
        addLabel="Tạo báo cáo mới"
        actions={(row: any) => (
          <div className="flex items-center justify-end gap-1">
            <button className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg transition-colors" title="Xem chi tiết">
              <Eye className="w-4 h-4" />
            </button>
            <button className="p-1.5 hover:bg-blue-50 text-blue-500 rounded-lg transition-colors" title="Tải xuống">
              <Download className="w-4 h-4" />
            </button>
            <button onClick={() => handleDelete(row.id)} className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg transition-colors" title="Xóa">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      />

      {/* Modal tạo báo cáo */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Tạo báo cáo phân tích mới">
        <form onSubmit={handleCreateReport} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-600 mb-1.5 block uppercase tracking-wider">Kỳ báo cáo *</label>
              <input 
                required 
                type="month" 
                value={modalMonth} 
                onChange={e => setModalMonth(e.target.value)} 
                className="input-field w-full" 
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 mb-1.5 block uppercase tracking-wider">Loại báo cáo *</label>
              <select 
                value={form.loai} 
                onChange={e => setForm({...form, loai: e.target.value})} 
                className="input-field w-full"
              >
                {REPORT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          
          <div className="bg-slate-50 p-5 rounded-xl mt-4 border border-slate-200 relative overflow-hidden">
            {isCalculating ? (
              <div className="flex flex-col items-center justify-center py-6 text-slate-500 gap-3">
                <div className="w-6 h-6 border-2 border-slate-200 border-t-[#4EB5C3] rounded-full animate-spin"></div>
                <p className="text-xs font-semibold animate-pulse">Đang trích xuất dữ liệu...</p>
              </div>
            ) : (
              <>
                <p className="text-xs font-bold text-slate-400 mb-3 uppercase tracking-wider">Dữ liệu sẽ được lưu chốt</p>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-slate-500 mb-1">Doanh thu</p>
                    <p className="font-bold text-emerald-600">{modalStats.tong_doanh_thu.toLocaleString('vi-VN')} đ</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-1">Lượt khách</p>
                    <p className="font-bold text-slate-800">{modalStats.luot_khach}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-1">Công suất TB</p>
                    <p className="font-bold text-[#8b5cf6]">{modalStats.cong_suat_tb}%</p>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} disabled={submitting} className="px-5 py-2 text-sm font-semibold text-slate-500 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors disabled:opacity-50">Hủy</button>
            <button type="submit" disabled={submitting || isCalculating} className="px-6 py-2 bg-[#4EB5C3] text-white rounded-xl text-sm font-bold hover:bg-[#3da4b2] transition-all shadow-lg shadow-cyan-500/20 flex items-center gap-2 disabled:opacity-50">
              {submitting ? 'Đang lưu...' : 'Lưu báo cáo'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={!!deleteId}
        title="Xóa báo cáo"
        message="Xóa báo cáo này?"
        confirmLabel="Xóa"
        danger
        onConfirm={confirmDelete}
        onClose={() => setDeleteId(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
};
