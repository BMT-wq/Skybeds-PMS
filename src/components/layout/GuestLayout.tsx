'use client';
// src/components/layout/GuestLayout.tsx
// Khung trang khách: navbar tối giản + footer, không Sidebar/InternalChat

import React, { useState } from 'react';
import Link from 'next/link';
import { MotionConfig } from 'motion/react';
import { useAuth } from '@/context/AuthContext';
import { AuthModal } from '@/components/guest/AuthModal';
import { isStaff } from '@/lib/auth';

export const GuestLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF9F6] text-[#18181B] font-sans flex flex-col">
        <header className="sticky top-0 z-40 bg-[#FAF9F6]/90 backdrop-blur-md border-b border-stone-200">
          <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
            <Link href="/" className="font-display text-2xl tracking-tight text-[#1B6B78]">
              Skybeds
            </Link>

            <nav className="hidden md:flex items-center gap-7 text-sm text-[#57534E]">
              <Link href="/" className="hover:text-[#1B6B78] transition-colors">Trang chủ</Link>
              <Link href="/#rooms" className="hover:text-[#1B6B78] transition-colors">Hạng phòng</Link>
              <Link href="/my-booking" className="hover:text-[#1B6B78] transition-colors">Tra cứu đặt phòng</Link>
            </nav>

            <div className="flex items-center gap-2 sm:gap-3">
              {user ? (
                <div className="flex items-center gap-2">
                  {isStaff(user.role) && (
                    <Link
                      href="/admin"
                      className="inline-flex items-center h-9 px-3 rounded-full border border-[#1B6B78] text-xs font-semibold text-[#1B6B78] hover:bg-[#1B6B78]/5 transition-colors"
                    >
                      Vào trang Quản trị
                    </Link>
                  )}
                  <span className="hidden sm:inline-flex items-center h-9 px-3 rounded-full border border-[#1B6B78]/25 bg-[#1B6B78]/5 text-xs font-semibold text-[#1B6B78] max-w-[140px] truncate">
                    {user.fullName}
                  </span>
                  <button onClick={() => logout()} className="text-xs text-[#57534E] hover:text-[#1B6B78]">Thoát</button>
                </div>
              ) : (
                <button
                  onClick={() => setAuthOpen(true)}
                  className="h-10 px-3 text-sm text-[#57534E] hover:text-[#1B6B78] transition-colors"
                >
                  Đăng nhập
                </button>
              )}
              <Link
                href="/book"
                className="inline-flex items-center h-10 px-4 sm:px-5 rounded-lg bg-[#1B6B78] text-white text-sm font-semibold hover:bg-[#134E58] transition-colors"
              >
                Đặt phòng
              </Link>
            </div>
          </div>
          <nav className="md:hidden flex items-center gap-5 overflow-x-auto px-5 h-11 text-sm text-[#57534E] border-t border-stone-200">
            <Link href="/" className="whitespace-nowrap hover:text-[#1B6B78]">Trang chủ</Link>
            <Link href="/#rooms" className="whitespace-nowrap hover:text-[#1B6B78]">Hạng phòng</Link>
            <Link href="/my-booking" className="whitespace-nowrap hover:text-[#1B6B78]">Tra cứu đặt phòng</Link>
          </nav>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-stone-200 mt-20">
          <div className="max-w-6xl mx-auto px-5 py-10 grid gap-8 sm:grid-cols-3 text-sm text-[#57534E]">
            <div>
              <p className="font-display text-xl text-[#1B6B78] mb-2">Skybeds</p>
              <p className="leading-relaxed">Đặt phòng trực tiếp, xác nhận nhanh, giá tốt nhất.</p>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-[#18181B] mb-2">Liên hệ</p>
              <p className="tabular-nums">Hotline: 1900 0000</p>
              <p>hello@skybeds.vn</p>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-[#18181B] mb-2">Dành cho khách</p>
              <Link href="/my-booking" className="block hover:text-[#1B6B78]">Tra cứu / hủy đặt phòng</Link>
              <Link href="/login" className="block hover:text-[#1B6B78]">Đăng nhập nhân viên</Link>
            </div>
          </div>
        </footer>

        <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      </div>
    </MotionConfig>
  );
};
