'use client';
// src/page-components/AdminUsers.tsx – Quản trị người dùng

import React, { useState, useEffect, useMemo } from 'react';
import { Edit, Lock, Unlock, RefreshCw, Eye, EyeOff } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Toast, ToastState } from '@/components/ui/Toast';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { collection, onSnapshot, doc, setDoc, updateDoc } from 'firebase/firestore';
import { hash } from 'bcryptjs';
import { db } from '@/lib/firebase';

const ROLES = ['Admin', 'Lễ tân', 'Thu ngân', 'Buồng phòng', 'Kế toán'];
const STATUS_OPTIONS = ['Hoạt động', 'Tạm khóa'];

const COLUMNS = [
  { key: 'id',        label: 'MÃ NV', render: (v: string) => <span className="font-bold text-[#4EB5C3]">{v}</span> },
  { key: 'fullName',  label: 'HỌ TÊN', render: (v: string) => <span className="font-semibold text-slate-800">{v}</span> },
  { key: 'email',     label: 'EMAIL' },
  { key: 'role',      label: 'VAI TRÒ', render: (v: string) => <Badge label={v} variant={v === 'Admin' ? 'warning' : 'default'} /> },
  { key: 'phone',     label: 'SĐT' },
  { key: 'status',    label: 'TRẠNG THÁI', render: (v: string) => (
      <div className="flex justify-start">
        <Badge label={v} variant={v === 'Hoạt động' ? 'success' : 'danger'} />
      </div>
    ) 
  },
];

export const AdminUsers: React.FC = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ type: 'toggle' | 'reset'; row: any } | null>(null);
  
  // States for List View
  const [roleFilter, setRoleFilter] = useState('Tất cả');

  // States for Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  
  // Password UX states
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const [form, setForm] = useState({ 
    id: '', 
    fullName: '', 
    email: '', 
    password: '', 
    confirmPassword: '', 
    phone: '', 
    role: 'Lễ tân', 
    status: 'Hoạt động' 
  });

  // 1. Fetch from Firebase
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'users'), (snap) => {
      const arr = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      // Sắp xếp theo ID
      arr.sort((a, b) => a.id.localeCompare(b.id));
      setData(arr);
      setLoading(false);
    }, (error) => {
      console.error("Lỗi lấy dữ liệu users:", error);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  // 2. Pre-filter data for Role
  const filteredData = useMemo(() => {
    if (roleFilter === 'Tất cả') return data;
    return data.filter(user => user.role === roleFilter);
  }, [data, roleFilter]);

  // 3. Actions
  const handleToggleStatus = (row: any) => setConfirmAction({ type: 'toggle', row });
  const handleResetPassword = (row: any) => setConfirmAction({ type: 'reset', row });

  const confirmUserAction = async () => {
    if (!confirmAction) return;
    const { type, row } = confirmAction;
    setConfirmAction(null);
    try {
      if (type === 'toggle') {
        const newStatus = row.status === 'Hoạt động' ? 'Tạm khóa' : 'Hoạt động';
        await updateDoc(doc(db, 'users', row.id), { status: newStatus });
        setToast({ type: 'success', message: `Đã ${newStatus === 'Tạm khóa' ? 'khóa' : 'mở khóa'} tài khoản [${row.fullName}].` });
      } else {
        await updateDoc(doc(db, 'users', row.id), { password: await hash('123456', 10) });
        setToast({ type: 'success', message: 'Đã reset mật khẩu thành công!' });
      }
    } catch (error) {
      console.error(error);
      setToast({ type: 'error', message: 'Thao tác thất bại. Vui lòng thử lại!' });
    }
  };

  const handleEdit = (row: any) => {
    setForm({
      id: row.id,
      fullName: row.fullName || '',
      email: row.email || '',
      password: '',
      confirmPassword: '',
      phone: row.phone || '',
      role: row.role || 'Lễ tân',
      status: row.status || 'Hoạt động'
    });
    setPasswordError('');
    setIsEditing(true);
    setModalOpen(true);
  };

  const resetForm = () => {
    setForm({ 
      id: '', fullName: '', email: '', password: '', confirmPassword: '', 
      phone: '', role: 'Lễ tân', status: 'Hoạt động' 
    });
    setPasswordError('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setIsEditing(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!isEditing && !form.password) {
      setPasswordError('Vui lòng nhập mật khẩu!');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setPasswordError('Mật khẩu xác nhận không khớp!');
      return;
    }
    setPasswordError('');

    setSubmitting(true);
    try {
      const payload = {
        fullName: form.fullName,
        email: form.email,
        ...(form.password ? { password: await hash(form.password, 10) } : {}),
        phone: form.phone,
        role: form.role,
        status: form.status,
        updatedAt: new Date().toISOString()
      };

      if (isEditing && form.id) {
        await updateDoc(doc(db, 'users', form.id), payload);
      } else {
        const newId = `NV${Math.floor(1000 + Math.random() * 9000)}`;
        await setDoc(doc(db, 'users', newId), { ...payload, createdAt: new Date().toISOString() });
      }

      setModalOpen(false);
      resetForm();
    } catch (error) {
      console.error(error);
      setToast({ type: 'error', message: 'Đã có lỗi xảy ra khi lưu Firebase!' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">Quản trị người dùng</h1>
          <p className="text-slate-500 text-sm mt-1">Phân quyền, kiểm soát truy cập và bảo mật tài khoản hệ thống</p>
        </div>
      </div>

      <DataTable
        title="Danh sách nhân sự"
        columns={COLUMNS}
        data={filteredData}
        loading={loading}
        searchKeys={['id', 'fullName', 'email', 'phone']}
        // Status filter (native)
        filterKey="status"
        filterOptions={STATUS_OPTIONS}
        // Custom Role Filter Injected into Toolbar
        toolbarChildren={
          <div className="flex items-center gap-2 ml-1">
            <select 
              value={roleFilter} 
              onChange={e => setRoleFilter(e.target.value)} 
              className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-[#4EB5C3] focus:outline-none focus:ring-2 focus:ring-cyan-500/20 cursor-pointer shadow-sm hover:border-cyan-200 transition-colors"
            >
              <option value="Tất cả">Tất cả Vai trò</option>
              {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        }
        onAdd={() => { resetForm(); setModalOpen(true); }}
        addLabel="Thêm nhân viên"
        actions={(row) => (
          <div className="flex items-center justify-end gap-1">
            <button 
              onClick={() => handleEdit(row)} 
              className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg transition-colors" 
              title="Chỉnh sửa"
            >
              <Edit className="w-4 h-4" />
            </button>
            <button 
              onClick={() => handleToggleStatus(row)} 
              className={`p-1.5 rounded-lg transition-colors ${row.status === 'Hoạt động' ? 'hover:bg-amber-50 text-amber-500' : 'hover:bg-green-50 text-green-500'}`} 
              title={row.status === 'Hoạt động' ? 'Khóa tài khoản' : 'Mở khóa'}
            >
              {row.status === 'Hoạt động' ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            </button>
            <button 
              onClick={() => handleResetPassword(row)} 
              className="p-1.5 hover:bg-blue-50 text-blue-500 rounded-lg transition-colors" 
              title="Khôi phục mật khẩu gốc"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        )}
      />

      {/* Modal User Form */}
      <Modal 
        isOpen={modalOpen} 
        onClose={() => { setModalOpen(false); resetForm(); }} 
        title={isEditing ? "Cập nhật nhân viên" : "Thêm nhân viên mới"} 
        size="lg"
      >
        <form onSubmit={handleSubmit} className="p-0 md:p-2 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Họ và tên *</label>
              <input required value={form.fullName} onChange={e => setForm({...form, fullName: e.target.value})} className="input-field w-full" placeholder="VD: Nguyễn Văn A" />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Số điện thoại</label>
              <input type="tel" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className="input-field w-full" placeholder="0901234567" />
            </div>

            <div className="col-span-2">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Email (Tài khoản) *</label>
              <input required type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="input-field w-full" placeholder="nv@skybeds.com" disabled={isEditing} />
              {isEditing && <p className="text-xs text-slate-400 mt-1 italic">Email là định danh tĩnh không thể thay đổi.</p>}
            </div>

            {/* Mật khẩu UX */}
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Mật khẩu {isEditing ? '(để trống nếu giữ nguyên)' : '*'}</label>
              <div className="relative">
                <input 
                  required={!isEditing}
                  type={showPassword ? "text" : "password"} 
                  value={form.password} 
                  onChange={e => { setForm({...form, password: e.target.value}); setPasswordError(''); }} 
                  className={`input-field w-full pr-10 ${passwordError ? 'border-red-400 focus:ring-red-500/20' : ''}`} 
                  placeholder="••••••••" 
                />
                <button 
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Xác nhận mật khẩu {isEditing ? '(để trống nếu giữ nguyên)' : '*'}</label>
              <div className="relative">
                <input 
                  required={!isEditing}
                  type={showConfirmPassword ? "text" : "password"} 
                  value={form.confirmPassword} 
                  onChange={e => { setForm({...form, confirmPassword: e.target.value}); setPasswordError(''); }} 
                  className={`input-field w-full pr-10 ${passwordError ? 'border-red-400 focus:ring-red-500/20' : ''}`} 
                  placeholder="••••••••" 
                />
                <button 
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {passwordError && <p className="text-xs font-semibold text-red-500 mt-1">{passwordError}</p>}
            </div>

            {/* Phân quyền */}
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Vai trò (Phân quyền) *</label>
              <select required value={form.role} onChange={e => setForm({...form, role: e.target.value})} className="input-field w-full">
                {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Trạng thái *</label>
              <select required value={form.status} onChange={e => setForm({...form, status: e.target.value})} className="input-field w-full">
                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button 
              type="button" 
              onClick={() => { setModalOpen(false); resetForm(); }} 
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-slate-500 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors disabled:opacity-50"
            >
              Hủy
            </button>
            <button 
              type="submit" 
              disabled={submitting}
              className="px-6 py-2 bg-[#4EB5C3] text-white rounded-xl text-sm font-bold hover:bg-[#3da4b2] transition-all shadow-lg shadow-cyan-500/20 disabled:opacity-50"
            >
              {submitting ? 'Đang lưu...' : (isEditing ? 'Lưu thay đổi' : 'Tạo nhân viên')}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={!!confirmAction}
        title={confirmAction?.type === 'reset' ? 'Reset mật khẩu' : 'Xác nhận thay đổi trạng thái'}
        message={
          confirmAction
            ? confirmAction.type === 'reset'
              ? `Reset mật khẩu cho [${confirmAction.row.fullName}] về mặc định (123456)?`
              : `Bạn có chắc muốn ${confirmAction.row.status === 'Hoạt động' ? 'khóa' : 'mở khóa'} tài khoản [${confirmAction.row.fullName}]?`
            : ''
        }
        confirmLabel={confirmAction?.type === 'reset' ? 'Reset' : 'Đồng ý'}
        danger={confirmAction?.type === 'toggle' && confirmAction.row.status === 'Hoạt động'}
        onConfirm={confirmUserAction}
        onClose={() => setConfirmAction(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
};
