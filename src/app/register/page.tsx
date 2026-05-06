'use client';
// src/app/register/page.tsx

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Hotel, Lock, Mail, User, Phone, AlertCircle, CheckCircle } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.fullName.trim()) e.fullName = 'Vui lòng nhập họ tên.';
    if (!form.email) e.email = 'Vui lòng nhập email.';
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Email không hợp lệ.';
    if (!form.phone) e.phone = 'Vui lòng nhập số điện thoại.';
    if (!form.password) e.password = 'Vui lòng nhập mật khẩu.';
    else if (form.password.length < 6) e.password = 'Mật khẩu tối thiểu 6 ký tự.';
    if (form.password !== form.confirmPassword) e.confirmPassword = 'Mật khẩu xác nhận không khớp.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    await new Promise(r => setTimeout(r, 1000)); // Giả lập API call
    setLoading(false);
    setSuccess(true);
    setTimeout(() => router.push('/login'), 2000);
  };

  const Field = ({ name, label, type = 'text', placeholder, icon: Icon, showToggle = false }: any) => (
    <div>
      <label className="text-slate-300 text-sm font-medium mb-2 block">{label}</label>
      <div className="relative">
        <Icon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          type={showToggle ? (showPwd ? 'text' : 'password') : type}
          value={(form as any)[name]}
          onChange={e => setForm({ ...form, [name]: e.target.value })}
          placeholder={placeholder}
          className={`w-full pl-10 ${showToggle ? 'pr-12' : 'pr-4'} py-3 bg-white/5 border rounded-xl text-white placeholder-slate-600 text-sm focus:outline-none focus:ring-2 transition-all ${
            errors[name] ? 'border-red-500/50 focus:ring-red-500/20' : 'border-white/10 focus:ring-[#4EB5C3]/30 focus:border-[#4EB5C3]/50'
          }`}
        />
        {showToggle && (
          <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500">
            {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>
      {errors[name] && <p className="text-red-400 text-xs mt-1.5">{errors[name]}</p>}
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1C252E] via-[#26323D] to-[#1a2836] flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-[#4EB5C3]/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-md relative">
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8 shadow-2xl">
          <div className="flex flex-col items-center mb-8">
            <div className="w-14 h-14 bg-[#4EB5C3] rounded-2xl flex items-center justify-center shadow-lg shadow-[#4EB5C3]/30 mb-4">
              <Hotel className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white">Tạo tài khoản</h1>
            <p className="text-slate-400 text-sm mt-1">Đăng ký để sử dụng Skybeds PMS</p>
          </div>

          {success ? (
            <div className="flex flex-col items-center py-8 gap-4">
              <CheckCircle className="w-16 h-16 text-green-400" />
              <p className="text-white font-semibold">Đăng ký thành công!</p>
              <p className="text-slate-400 text-sm">Đang chuyển về trang đăng nhập...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Field name="fullName" label="Họ và tên" placeholder="Nguyễn Văn A" icon={User} />
              <Field name="email" label="Email" type="email" placeholder="email@skybeds.com" icon={Mail} />
              <Field name="phone" label="Số điện thoại" placeholder="0901234567" icon={Phone} />
              <Field name="password" label="Mật khẩu" placeholder="••••••••" icon={Lock} showToggle />
              <Field name="confirmPassword" label="Xác nhận mật khẩu" placeholder="••••••••" icon={Lock} showToggle />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#4EB5C3] hover:bg-[#3da4b2] disabled:opacity-60 text-white font-semibold rounded-xl transition-all mt-2 text-sm"
              >
                {loading ? 'Đang tạo tài khoản...' : 'Đăng ký'}
              </button>
            </form>
          )}

          <p className="text-center text-slate-500 text-xs mt-6">
            Đã có tài khoản?{' '}
            <a href="/login" className="text-[#4EB5C3] hover:underline font-medium">Đăng nhập</a>
          </p>
        </div>
      </div>
    </div>
  );
}
