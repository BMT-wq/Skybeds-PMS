'use client';
// src/page-components/LoginForm.tsx
// Trang Đăng nhập với form validate và animation mượt mà

import React, { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Hotel, Lock, Mail, AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { redirectForRole } from '@/lib/auth';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Validate form trước khi submit
  const validate = () => {
    const newErrors: { email?: string; password?: string } = {};
    if (!form.email) newErrors.email = 'Vui lòng nhập email.';
    else if (!/\S+@\S+\.\S+/.test(form.email)) newErrors.email = 'Email không hợp lệ.';
    if (!form.password) newErrors.password = 'Vui lòng nhập mật khẩu.';
    else if (form.password.length < 6) newErrors.password = 'Mật khẩu tối thiểu 6 ký tự.';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;
    setLoading(true);
    const result = await login(form.email, form.password);
    setLoading(false);
    if (result.success) {
      // `from` chỉ được dùng nếu là route quản trị hợp lệ; Guest luôn về "/"
      router.push(redirectForRole(result.user?.role, searchParams.get('from')));
      router.refresh();
    } else {
      setServerError(result.error || 'Đăng nhập thất bại.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1C252E] via-[#26323D] to-[#1a2836] flex items-center justify-center p-4">
      {/* Background decorations */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-[#4EB5C3]/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-md relative">
        {/* Card */}
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8 shadow-2xl">
          
          {/* Logo */}
          <div className="flex flex-col items-center mb-8">
            <div className="w-14 h-14 bg-[#4EB5C3] rounded-2xl flex items-center justify-center shadow-lg shadow-[#4EB5C3]/30 mb-4">
              <Hotel className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white">Skybeds PMS</h1>
            <p className="text-slate-400 text-sm mt-1">Đăng nhập vào hệ thống quản lý</p>
          </div>

          {/* Hint tài khoản demo */}
          <div className="bg-[#4EB5C3]/10 border border-[#4EB5C3]/20 rounded-xl p-3 mb-6 text-center">
            <p className="text-[#4EB5C3] text-xs font-medium">Demo: admin@skybeds.com / admin123</p>
          </div>

          {/* Server Error */}
          {serverError && (
            <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl px-4 py-3 mb-5 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {serverError}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div>
              <label className="text-slate-300 text-sm font-medium mb-2 block">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="admin@skybeds.com"
                  className={`w-full pl-10 pr-4 py-3 bg-white/5 border rounded-xl text-white placeholder-slate-600 text-sm focus:outline-none focus:ring-2 transition-all ${
                    errors.email ? 'border-red-500/50 focus:ring-red-500/20' : 'border-white/10 focus:ring-[#4EB5C3]/30 focus:border-[#4EB5C3]/50'
                  }`}
                />
              </div>
              {errors.email && <p className="text-red-400 text-xs mt-1.5">{errors.email}</p>}
            </div>

            {/* Password */}
            <div>
              <label className="text-slate-300 text-sm font-medium mb-2 block">Mật khẩu</label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className={`w-full pl-10 pr-12 py-3 bg-white/5 border rounded-xl text-white placeholder-slate-600 text-sm focus:outline-none focus:ring-2 transition-all ${
                    errors.password ? 'border-red-500/50 focus:ring-red-500/20' : 'border-white/10 focus:ring-[#4EB5C3]/30 focus:border-[#4EB5C3]/50'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="text-red-400 text-xs mt-1.5">{errors.password}</p>}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#4EB5C3] hover:bg-[#3da4b2] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all duration-200 shadow-lg shadow-[#4EB5C3]/20 text-sm mt-2"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  Đang đăng nhập...
                </span>
              ) : 'Đăng nhập'}
            </button>
          </form>

          {/* Link đăng ký */}
          <p className="text-center text-slate-500 text-xs mt-6">
            Chưa có tài khoản?{' '}
            <a href="/register" className="text-[#4EB5C3] hover:underline font-medium">Đăng ký ngay</a>
          </p>
        </div>

        {/* Footer */}
        <p className="text-center text-slate-600 text-xs mt-6">© 2026 Skybeds PMS – Hệ thống quản lý khách sạn</p>
      </div>
    </div>
  );
}
