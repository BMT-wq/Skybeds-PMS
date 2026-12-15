'use client';
// src/components/guest/AuthModal.tsx – Đăng nhập / Đăng ký thành viên cho khách

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/context/AuthContext';
import { redirectForRole } from '@/lib/auth';

type Tab = 'login' | 'register';

interface AuthModalProps {
  open?: boolean;
  onClose?: () => void;
  defaultTab?: Tab;
  // page: dùng cùng giao diện ở /login thay vì dạng modal trong portal khách
  page?: boolean;
  from?: string | null;
}

const inputClass =
  'mt-1.5 w-full h-11 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm text-[#18181B] placeholder:text-stone-400';

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose, defaultTab = 'login', page = false, from }) => {
  const { login } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(defaultTab);
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // /login?tab=register và /login?tab=login dùng chung một component
  useEffect(() => { setTab(defaultTab); setError(''); }, [defaultTab]);

  const reset = () => {
    setForm({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' });
    setError('');
    setShowPassword(false);
    setTab(defaultTab);
  };

  const close = () => {
    reset();
    onClose?.();
  };

  const switchTab = (next: Tab) => {
    setTab(next);
    setError('');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.email || !form.password) return setError('Vui lòng nhập email và mật khẩu.');
    setLoading(true);
    const result = await login(form.email.trim(), form.password);
    setLoading(false);
    if (result.success) {
      close();
      // Trang /login luôn chuyển theo role (giữ `from` nếu là route admin hợp lệ);
      // trong portal khách thì chỉ nhân viên mới rời trang, khách giữ nguyên chỗ đang đứng.
      if (page || result.user?.role !== 'Guest') {
        router.push(redirectForRole(result.user?.role, from));
        router.refresh();
      }
    } else setError(result.error || 'Đăng nhập thất bại.');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.fullName.trim()) return setError('Vui lòng nhập họ tên.');
    if (!/\S+@\S+\.\S+/.test(form.email)) return setError('Email không hợp lệ.');
    if (!form.phone.trim()) return setError('Vui lòng nhập số điện thoại.');
    if (form.password.length < 6) return setError('Mật khẩu tối thiểu 6 ký tự.');
    if (form.password !== form.confirmPassword) return setError('Mật khẩu xác nhận không khớp.');

    setLoading(true);
    try {
      const email = form.email.trim().toLowerCase();
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: form.fullName.trim(), email, phone: form.phone.trim(), password: form.password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Không thể tạo tài khoản. Vui lòng thử lại.');
        return;
      }
      const result = await login(email, form.password);
      if (result.success) {
        close();
        if (page) router.push('/');
      } else setError(result.error || 'Tạo tài khoản xong nhưng đăng nhập thất bại.');
    } catch (err) {
      console.error('Lỗi đăng ký:', err);
      setError('Không thể tạo tài khoản. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const content = (
    <>
      {/* Tab trượt */}
      <div className="relative grid grid-cols-2 bg-[#FAF9F6] border border-stone-200 rounded-lg p-1 mb-5">
        <span
          aria-hidden
          className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-md bg-white border border-stone-200 shadow-sm transition-transform duration-300 ${tab === 'login' ? 'translate-x-0' : 'translate-x-full'
            }`}
        />
        <button type="button" onClick={() => switchTab('login')} className={`relative z-10 h-10 text-sm font-semibold ${tab === 'login' ? 'text-[#1B6B78]' : 'text-[#57534E]'}`}>
          Đăng nhập
        </button>
        <button type="button" onClick={() => switchTab('register')} className={`relative z-10 h-10 text-sm font-semibold ${tab === 'register' ? 'text-[#1B6B78]' : 'text-[#57534E]'}`}>
          Đăng ký
        </button>
      </div>

      <form onSubmit={tab === 'login' ? handleLogin : handleRegister} className="space-y-4">
        {tab === 'register' && (
          <>
            <label className="block text-xs font-semibold text-[#57534E]">Họ tên
              <input value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} className={inputClass} placeholder="Nguyễn Văn A" />
            </label>
            <label className="block text-xs font-semibold text-[#57534E]">Số điện thoại
              <input type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className={`${inputClass} tabular-nums`} placeholder="0901234567" />
            </label>
          </>
        )}

        <label className="block text-xs font-semibold text-[#57534E]">Email
          <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className={inputClass} placeholder="email@example.com" />
        </label>

        <label className="block text-xs font-semibold text-[#57534E]">Mật khẩu
          <span className="relative block">
            <input
              type={showPassword ? 'text' : 'password'}
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              className={`${inputClass} pr-11`}
              placeholder="Tối thiểu 6 ký tự"
            />
            <button
              type="button"
              onClick={() => setShowPassword(v => !v)}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              className="absolute right-1 top-1 h-9 w-9 flex items-center justify-center text-stone-400 hover:text-[#1B6B78]"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </span>
        </label>

        {tab === 'register' && (
          <label className="block text-xs font-semibold text-[#57534E]">Xác nhận mật khẩu
            <input
              type={showPassword ? 'text' : 'password'}
              value={form.confirmPassword}
              onChange={e => setForm({ ...form, confirmPassword: e.target.value })}
              className={inputClass}
              placeholder="Nhập lại mật khẩu"
            />
          </label>
        )}

        {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="h-11 w-full rounded-md bg-[#1B6B78] text-white text-sm font-semibold hover:bg-[#134E58] transition-colors disabled:opacity-50"
        >
          {loading ? 'Đang xử lý...' : tab === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
        </button>
      </form>

      <p className="mt-4 text-center text-xs text-[#57534E]">
        Thành viên được giảm 5% khi đặt phòng.
      </p>
      {page && tab === 'login' && <p className="mt-2 text-center text-xs text-[#1B6B78]"></p>}
    </>
  );

  if (page) return (
    <main className="min-h-screen flex items-center justify-center bg-[#FAF9F6] p-4">
      <section className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
        <h1 className="mb-5 text-center font-display text-2xl text-[#1B6B78]">Skybeds</h1>
        {content}
      </section>
    </main>
  );

  return (
    <Modal isOpen={!!open} onClose={close} title="Tài khoản khách" size="sm">
      {content}
    </Modal>
  );
};
