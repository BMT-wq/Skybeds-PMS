'use client';
// src/app/occupancy-forecast/page.tsx

import React, { useState, useEffect } from 'react';
import { Timestamp } from 'firebase/firestore';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { OccupancyForecast, ForecastFormState, ForecastTableRow } from '@/types';
import {
  getForecastStats,
  addForecastRecord,
  subscribeForecastRecords,
} from '@/services/forecastService';

// --- Định nghĩa cột bảng ---
const COLUMNS = [
  { key: 'displayId',        label: 'MÃ' },
  { key: 'dateStr',          label: 'NGÀY' },
  { key: 'dp_xac_nhan',      label: 'ĐP XÁC NHẬN' },
  { key: 'dp_tam_thoi',      label: 'ĐP TẠM THỜI' },
  { key: 'du_kien_den',      label: 'DỰ KIẾN ĐẾN' },
  { key: 'du_kien_di',       label: 'DỰ KIẾN ĐI' },
  {
    key: 'cong_suat_du_bao',
    label: 'CÔNG SUẤT DỰ BÁO',
    render: (v: number) => (
      <span className="font-bold text-[#4EB5C3]">{v ?? 0}%</span>
    ),
  },
  {
    key: 'doanh_thu_du_bao',
    label: 'DOANH THU DỰ BÁO',
    render: (v: number) => (
      <span className="font-semibold">{v?.toLocaleString('vi-VN')} đ</span>
    ),
  },
  { key: 'ghi_chu', label: 'GHI CHÚ' },
];

// --- Giá trị mặc định cho form ---
const DEFAULT_FORM: ForecastFormState = {
  startDate: new Date().toISOString().split('T')[0],
  notes: '',
};

export default function OccupancyForecastPage() {
  const [forecastRows, setForecastRows] = useState<ForecastTableRow[]>([]);
  const [isLoading, setIsLoading]       = useState(true);
  const [isModalOpen, setIsModalOpen]   = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm]                 = useState<ForecastFormState>(DEFAULT_FORM);

  // --- Đăng ký lắng nghe realtime thông qua service ---
  useEffect(() => {
    setIsLoading(true);

    const unsubscribe = subscribeForecastRecords(
      (rows) => {
        setForecastRows(rows);
        setIsLoading(false);
      },
      (_error) => {
        // Lỗi đã được log trong service; tắt loading để UI không bị treo
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // --- Xử lý tạo dự báo mới ---
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // 1. Tự động tính toán các chỉ số từ dữ liệu đặt phòng thực tế
      const stats = await getForecastStats(form.startDate);

      // 2. Tổng hợp bản ghi hoàn chỉnh
      const newRecord: Omit<OccupancyForecast, 'id'> = {
        ma: `FC${Date.now().toString().slice(-5)}`,
        ngay: Timestamp.fromDate(new Date(form.startDate)),
        dp_xac_nhan:      stats.dp_xac_nhan,
        dp_tam_thoi:      stats.dp_tam_thoi,
        du_kien_den:      stats.du_kien_den,
        du_kien_di:       stats.du_kien_di,
        cong_suat_du_bao: stats.cong_suat_du_bao,
        doanh_thu_du_bao: stats.doanh_thu_du_bao,
        ghi_chu:          form.notes,
      };

      // 3. Ghi vào Firestore qua service
      await addForecastRecord(newRecord);

      setIsModalOpen(false);
      setForm(DEFAULT_FORM);
    } catch (error) {
      console.error('[OccupancyForecastPage] Lỗi khi tạo dự báo:', error);
      // TODO: Hiển thị toast thông báo lỗi cho người dùng
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setForm(DEFAULT_FORM);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dự báo công suất</h1>
        <p className="text-slate-500 text-sm mt-1">Phân tích và dự báo công suất phòng 7 ngày tới</p>
      </div>

      <DataTable
        title="Bảng dự báo 7 ngày"
        columns={COLUMNS}
        data={forecastRows}
        loading={isLoading}
        searchKeys={['displayId', 'dateStr']}
        onAdd={() => setIsModalOpen(true)}
        addLabel="+ Tạo dự báo mới"
      />

      {/* Modal tạo dự báo mới */}
      <Modal isOpen={isModalOpen} onClose={handleCloseModal} title="Tạo dự báo công suất mới">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
              Ngày bắt đầu dự báo *
            </label>
            <input
              required
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="input-field w-full"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Ghi chú</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={4}
              className="input-field resize-none w-full"
              placeholder="Nhập ghi chú cho đợt dự báo này..."
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleCloseModal}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-sm bg-[#4EB5C3] text-white rounded-lg hover:bg-[#3da4b2] font-semibold flex items-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  Đang tính toán...
                </>
              ) : (
                'Tạo dự báo'
              )}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
