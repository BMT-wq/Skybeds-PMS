'use client';
// src/page-components/CategoryRates.tsx – Danh mục & Giá

import React, { useState, useEffect } from 'react';
import { Edit, Trash2 } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';

const STATUS_OPTIONS = ['Hoạt động', 'Tạm ngưng'];

const COLUMNS = [
  { key: 'id',          label: 'Mã' },
  { key: 'name',        label: 'Loại phòng' },
  { key: 'description', label: 'Mô tả' },
  { key: 'baseRate',    label: 'Giá cơ bản',      render: (v: number) => <span className="font-semibold text-[#4EB5C3]">{v?.toLocaleString('vi-VN')} ₫</span> },
  { key: 'weekendRate', label: 'Giá cuối tuần',   render: (v: number) => `${v?.toLocaleString('vi-VN')} ₫` },
  { key: 'peakRate',    label: 'Giá cao điểm',    render: (v: number) => `${v?.toLocaleString('vi-VN')} ₫` },
  { key: 'maxOccupancy',label: 'Sức chứa tối đa' },
  { key: 'totalRooms',  label: 'Số phòng' },
  { key: 'status',      label: 'Trạng thái',       render: (v: string) => <Badge label={v} /> },
];

export const CategoryRates: React.FC = () => {
  const [data, setData]   = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm]   = useState({ name: '', description: '', baseRate: '', weekendRate: '', peakRate: '', maxOccupancy: 2, totalRooms: 1, status: 'Hoạt động' });

  const fetchData = async () => {
    setLoading(true);
    const res = await fetch('/api/categories').catch(() => null);
    const json = (res && res.ok) ? await res.json() : { data: [] };
    setData(json?.data || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, baseRate: Number(form.baseRate), weekendRate: Number(form.weekendRate), peakRate: Number(form.peakRate) }),
    });
    setModalOpen(false);
    fetchData();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Danh mục & Giá</h1>
        <p className="text-slate-500 text-sm mt-1">Quản lý loại phòng và cấu hình bảng giá</p>
      </div>
      <DataTable
        title="Bảng giá phòng"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={['name', 'description']}
        filterKey="status"
        filterOptions={STATUS_OPTIONS}
        onAdd={() => setModalOpen(true)}
        addLabel="Thêm loại phòng"
        actions={(row) => (
          <>
            <button className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg"><Edit className="w-3.5 h-3.5" /></button>
            <button className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
          </>
        )}
      />
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Thêm loại phòng mới" size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Tên loại phòng *</label>
              <input required value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="input-field" placeholder="Standard" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Mô tả</label>
              <input value={form.description} onChange={e => setForm({...form, description: e.target.value})} className="input-field" placeholder="Phòng tiêu chuẩn" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Giá cơ bản (VND) *</label>
              <input required type="number" value={form.baseRate} onChange={e => setForm({...form, baseRate: e.target.value})} className="input-field" placeholder="700000" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Giá cuối tuần (VND)</label>
              <input type="number" value={form.weekendRate} onChange={e => setForm({...form, weekendRate: e.target.value})} className="input-field" placeholder="850000" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Giá cao điểm (VND)</label>
              <input type="number" value={form.peakRate} onChange={e => setForm({...form, peakRate: e.target.value})} className="input-field" placeholder="1000000" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Sức chứa tối đa</label>
              <input type="number" min={1} value={form.maxOccupancy} onChange={e => setForm({...form, maxOccupancy: +e.target.value})} className="input-field" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600">Hủy</button>
            <button type="submit" className="px-5 py-2 text-sm bg-[#4EB5C3] text-white rounded-lg hover:bg-[#3da4b2] font-semibold">Lưu</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
