"use client";
// src/components/layout/MainLayout.tsx – Phiên bản nâng cấp
// Sidebar có thể đóng/mở, tự động điều chỉnh margin-left của nội dung
// Ẩn Sidebar/Header trên trang login & register

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { InternalChat } from '../ui/InternalChat';

const AUTH_PAGES = ['/login', '/register'];

interface MainLayoutProps {
  children: React.ReactNode;
}

export const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  // Trang auth không có sidebar/header
  if (AUTH_PAGES.includes(pathname)) {
    return <>{children}</>;
  }

  const sidebarWidth = collapsed ? 68 : 260;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />
      <div
        className="flex-1 flex flex-col min-h-screen transition-all duration-300"
        style={{ marginLeft: sidebarWidth }}
      >
        <Header />
        <main className="flex-1 p-6 lg:p-8 overflow-x-hidden">
          {children}
        </main>
        
        {/* Floating Internal Chat */}
        <InternalChat />
      </div>
    </div>
  );
};
