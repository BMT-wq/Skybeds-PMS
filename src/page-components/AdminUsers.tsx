'use client';
// src/page-components/AdminUsers.tsx – Quản trị người dùng

import React, { useState, useEffect } from 'react';
import { Edit, Trash2, ShieldCheck, ShieldOff } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';

const ROLES = ['Quản trị', 'Lễ tân', 'Thu ngân', 'Buồng phòng', 'Kỹ thuật', 'Kiểm toán'];
const STATUS_OPTIONS = ['Hoạt động', 'Không hoạt động'];

const COLUMNS = [
  { key: 'id',        label: 'Mã NV' },
  { key: 'fullName',  label: 'Họ tên' },
  { key: 'email',     label: 'Email' },
  { key: 'role',      label: 'Vai trò' },
  { key: 'department',label: 'Phòng ban' },
  { key: 'phone',     label: 'SĐT' },
  { key: 'lastLogin', label: 'Đăng nhập cuối' },
  { key: 'status',    label: 'Trạng thái', render: (v: string) => <Badge label={v} /> },
];

export const AdminUsers: React.FC = () => {
  const [data, setData]   = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ fullName: '', email: '', password: '', phone: '', role: 'Lễ tân', department: '', status: 'Hoạt động' });

  const fetchData = async () => {
    setLoading(true);
    const res = await fetch('/api/users').catch(() => null);
    const json = (res && res.ok) ? await res.json() : { data: [] };
    // Ẩn field password khi hiển thị
    setData((json?.data || []).map(({ password, ...u }: any) => u));
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const handleToggleStatus = async (row: any) => {
    const newStatus = row.status === 'Hoạt động' ? 'Không hoạt động' : 'Hoạt động';
    await fetch('/api/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, status: newStatus }),
    });
    fetchData();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      setModalOpen(false);
      setForm({ fullName: '', email: '', password: '', phone: '', role: 'Lễ tân', department: '', status: 'Hoạt động' });
      await fetchData();
    } finally { setSubmitting(false); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Quản trị người dùng</h1>
        <p className="text-slate-500 text-sm mt-1">Quản lý tài khoản và phân quyền nhân viên</p>
      </div>

      <DataTable
        title="Danh sách nhân viên"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={['fullName', 'email', 'role', 'department']}
        filterKey="status"
        filterOptions={STATUS_OPTIONS}
        onAdd={() => setModalOpen(true)}
        addLabel="Thêm nhân viên"
        actions={(row) => (
          <>
            <button onClick={() => handleToggleStatus(row)} className={`p-1.5 rounded-lg transition-colors ${row.status === 'Hoạt động' ? 'hover:bg-red-50 text-red-500' : 'hover:bg-green-50 text-green-500'}`} title={row.status === 'Hoạt động' ? 'Vô hiệu hóa' : 'Kích hoạt'}>
              {row.status === 'Hoạt động' ? <ShieldOff className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            </button>
            <button className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg"><Edit className="w-3.5 h-3.5" /></button>
            <button className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
          </>
        )}
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Thêm nhân viên mới" size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Họ và tên *</label>
              <input required value={form.fullName} onChange={e => setForm({...form, fullName: e.target.value})} className="input-field" placeholder="Nguyễn Văn A" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Email *</label>
              <input required type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="input-field" placeholder="nv@skybeds.com" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Mật khẩu *</label>
              <input required type="password" value={form.password} onChange={e => setForm({...form, password: e.target.value})} className="input-field" placeholder="••••••••" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Số điện thoại</label>
              <input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className="input-field" placeholder="0901234567" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Vai trò</label>
              <select value={form.role} onChange={e => setForm({...form, role: e.target.value})} className="input-field">
                {ROLES.map(r => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Phòng ban</label>
              <input value={form.department} onChange={e => setForm({...form, department: e.target.value})} className="input-field" placeholder="Lễ tân" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600">Hủy</button>
            <button type="submit" disabled={submitting} className="px-5 py-2 text-sm bg-[#4EB5C3] text-white rounded-lg hover:bg-[#3da4b2] font-semibold disabled:opacity-60">
              {submitting ? 'Đang lưu...' : 'Thêm nhân viên'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
