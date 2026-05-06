'use client';
// src/page-components/Reports.tsx – Báo cáo & Phân tích

import React, { useState, useEffect } from 'react';
import { FileText, Download, TrendingUp, Users, BedDouble, DollarSign, Trash2 } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { collection, onSnapshot, query, orderBy, Timestamp, doc, deleteDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getDashboardStats, addReportRecord } from '@/services/reportService';
import { DashboardStats, ReportRecord } from '@/types';

const REPORT_TYPES = ['Doanh thu', 'Công suất', 'Nhân sự', 'Kiểm toán'];

const COLUMNS = [
  { key: 'ma_bc',           label: 'MÃ BÁO CÁO', render: (v: string) => <span className="font-bold text-[#4EB5C3]">{v}</span> },
  { key: 'loai',            label: 'LOẠI' },
  { key: 'ky_bao_cao',      label: 'KỲ BÁO CÁO' },
  { key: 'tong_doanh_thu',  label: 'TỔNG DOANH THU', render: (v: number) => <span className="font-semibold text-emerald-600">{v > 0 ? `${v.toLocaleString('vi-VN')} đ` : '0 đ'}</span> },
  { key: 'cong_suat_tb',    label: 'CÔNG SUẤT TB', render: (v: number) => <span className="font-semibold">{v || 0}%</span> },
  { key: 'luot_khach',      label: 'LƯỢT KHÁCH', render: (v: number) => v > 0 ? v : '0' },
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
  const [data, setData] = useState<ReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  const [stats, setStats] = useState<DashboardStats>({
    tong_doanh_thu: 0,
    luot_khach: 0,
    cong_suat_tb: 0
  });

  const [form, setForm] = useState({
    loai: 'Doanh thu',
    ky_bao_cao: `Tháng ${new Date().getMonth() + 1}/${new Date().getFullYear()}`,
  });

  // 1. Fetch Stats (Dữ liệu thật)
  useEffect(() => {
    const fetchStats = async () => {
      try {
        setStatsLoading(true);
        const realStats = await getDashboardStats();
        setStats(realStats);
      } catch (error) {
        console.error("Lỗi khi load chỉ số:", error);
      } finally {
        setStatsLoading(false);
      }
    };
    fetchStats();
  }, []);

  // 2. Lắng nghe danh sách báo cáo
  useEffect(() => {
    const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const reportsData = snapshot.docs.map(docSnap => {
        const d = docSnap.data();
        let ngayTao = '';
        if (d.createdAt instanceof Timestamp) {
          ngayTao = d.createdAt.toDate().toLocaleDateString('vi-VN');
        }
        return {
          id: docSnap.id,
          ngay_tao: ngayTao,
          ...d
        } as unknown as ReportRecord;
      });
      setData(reportsData);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching reports:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // 3. Xử lý tạo báo cáo (Lấy dữ liệu thật)
  const handleCreateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      // Dùng luôn chỉ số stats hiện tại đã fetch từ Firebase
      await addReportRecord(stats, form.loai, form.ky_bao_cao);
      setModalOpen(false);
    } catch (error) {
      console.error("Lỗi khi tạo báo cáo:", error);
      alert("Đã xảy ra lỗi khi lưu báo cáo.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Xóa báo cáo này?")) {
      await deleteDoc(doc(db, 'reports', id));
    }
  };

  const handleExport = () => {
    const headers = 'Mã,Loại,Kỳ báo cáo,Tổng doanh thu,Công suất TB,Lượt khách,Ngày tạo,Trạng thái\n';
    const rows = data.map(r =>
      `${r.ma_bc},${r.loai},${r.ky_bao_cao},${r.tong_doanh_thu},${r.cong_suat_tb}%,${r.luot_khach},${r.createdAt ? r.createdAt.toDate().toLocaleDateString('vi-VN') : ''},${r.trang_thai}`
    ).join('\n');
    const blob = new Blob(['\ufeff' + headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'skybeds_reports.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Báo cáo & Phân tích</h1>
          <p className="text-slate-500 text-sm mt-1">Tổng hợp dữ liệu vận hành và tài chính khách sạn</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm"
          >
            <Download className="w-4 h-4" />
            Xuất CSV
          </button>
        </div>
      </div>

      {/* KPI Cards (Dữ liệu thật) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard 
          icon={DollarSign}  
          label="Tổng doanh thu" 
          value={`${stats.tong_doanh_thu.toLocaleString('vi-VN')} đ`} 
          color="bg-emerald-500" 
          loading={statsLoading}
        />
        <KpiCard 
          icon={Users}       
          label="Tổng lượt khách"          
          value={stats.luot_khach}  
          color="bg-blue-500" 
          loading={statsLoading}
        />
        <KpiCard 
          icon={BedDouble}   
          label="Công suất TB"   
          value={`${stats.cong_suat_tb}%`}                    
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

      {/* DataTable */}
      <DataTable
        title="Danh sách báo cáo"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={['ma_bc', 'loai', 'ky_bao_cao']}
        filterKey="loai"
        filterOptions={REPORT_TYPES}
        onAdd={() => setModalOpen(true)}
        addLabel="+ Tạo báo cáo"
        actions={(row: any) => (
          <div className="flex items-center gap-2">
            <button className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg transition-colors" title="Xem chi tiết">
              <FileText className="w-4 h-4" />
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
          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Loại báo cáo *</label>
            <select 
              value={form.loai} 
              onChange={e => setForm({...form, loai: e.target.value})} 
              className="input-field w-full"
            >
              {REPORT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Kỳ báo cáo *</label>
            <input 
              required 
              type="text" 
              value={form.ky_bao_cao} 
              onChange={e => setForm({...form, ky_bao_cao: e.target.value})} 
              className="input-field w-full" 
              placeholder="VD: Tháng 4/2026, Q1/2026..." 
            />
          </div>
          
          {/* Thông tin preview dữ liệu sẽ lưu */}
          <div className="bg-slate-50 p-4 rounded-lg mt-4 text-sm text-slate-600 border border-slate-200">
            <p className="font-semibold text-slate-800 mb-2">Dữ liệu sẽ được lưu chốt:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Doanh thu: <span className="font-medium">{stats.tong_doanh_thu.toLocaleString('vi-VN')} đ</span></li>
              <li>Lượt khách: <span className="font-medium">{stats.luot_khach}</span></li>
              <li>Công suất TB: <span className="font-medium">{stats.cong_suat_tb}%</span></li>
            </ul>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} disabled={submitting} className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 disabled:opacity-50">Hủy</button>
            <button type="submit" disabled={submitting} className="px-5 py-2 text-sm bg-[#4EB5C3] text-white rounded-lg hover:bg-[#3da4b2] font-semibold flex items-center gap-2 disabled:opacity-50">
              {submitting ? 'Đang lưu...' : 'Lưu báo cáo'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
