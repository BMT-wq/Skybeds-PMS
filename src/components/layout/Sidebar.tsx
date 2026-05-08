"use client";
// src/components/layout/Sidebar.tsx – Phiên bản nâng cấp
// Thêm: toggle đóng/mở, responsive mobile, hiển thị thông tin user

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Search, UserCheck, Wallet, Bed, Moon,
  BarChart3, FileText, Settings, Users, ChevronRight,
  PanelLeftClose, PanelLeftOpen, Hotel
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAuth } from '@/context/AuthContext';

const menuItems = [
  { icon: LayoutDashboard, label: 'Bảng điều khiển', path: '/', roles: ['Admin', 'Lễ tân', 'Thu ngân', 'Buồng phòng', 'Kế toán'] },
  { icon: Search,          label: 'Tìm kiếm đặt phòng', path: '/booking/search', roles: ['Admin', 'Lễ tân'] },
  { icon: UserCheck,       label: 'Lễ tân',              path: '/reception', roles: ['Admin', 'Lễ tân'] },
  { icon: Wallet,          label: 'Thu ngân',             path: '/cashier', roles: ['Admin', 'Thu ngân', 'Kế toán'] },
  { icon: Bed,             label: 'Buồng phòng',          path: '/housekeeping', roles: ['Admin', 'Buồng phòng', 'Lễ tân'] },
  { icon: Moon,            label: 'Kiểm toán đêm',        path: '/night-audit', roles: ['Admin', 'Lễ tân', 'Kế toán'] },
  { icon: BarChart3,       label: 'Dự báo công suất',     path: '/utilities/forecast', roles: ['Admin', 'Lễ tân', 'Kế toán'] },
  { icon: FileText,        label: 'Báo cáo',              path: '/reports', roles: ['Admin', 'Kế toán', 'Thu ngân', 'Lễ tân'] },
  { icon: Settings,        label: 'Danh mục & Giá',       path: '/category/rates', roles: ['Admin'] },
  { icon: Users,           label: 'Quản trị người dùng',  path: '/admin/users', roles: ['Admin'] },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggle }) => {
  const pathname = usePathname();
  const { user } = useAuth();

  return (
    <aside
      className={cn(
        'h-screen bg-sidebar text-slate-300 flex flex-col fixed left-0 top-0 z-50 transition-all duration-300 ease-in-out',
        collapsed ? 'w-[68px]' : 'w-[260px]'
      )}
    >
      {/* Header logo + toggle */}
      <div className={cn('flex items-center border-b border-slate-800 flex-shrink-0', collapsed ? 'justify-center py-4' : 'px-4 h-16 justify-between')}>
        {!collapsed && (
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-[#4EB5C3] rounded-lg flex items-center justify-center flex-shrink-0">
              <Hotel className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold text-white tracking-tight">Skybeds</span>
          </div>
        )}
        {collapsed && (
          <div className="w-8 h-8 bg-[#4EB5C3] rounded-lg flex items-center justify-center">
            <Hotel className="w-4 h-4 text-white" />
          </div>
        )}
        {!collapsed && (
          <button onClick={onToggle} className="p-1.5 text-slate-500 hover:text-white hover:bg-slate-800 rounded-lg transition-colors">
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Nút mở sidebar khi collapsed */}
      {collapsed && (
        <button onClick={onToggle} className="mx-auto mt-3 p-2 text-slate-500 hover:text-white hover:bg-slate-800 rounded-lg transition-colors">
          <PanelLeftOpen className="w-4 h-4" />
        </button>
      )}

      {/* Nav menu */}
      <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto scrollbar-thin">
        {menuItems.map((item) => {
          // Kiểm tra quyền truy cập (RBAC)
          const userRole = user?.role || 'Admin'; // Mặc định cho trường hợp chưa load kịp user
          if (!item.roles.includes(userRole) && userRole !== 'Admin') {
            // Nếu không có quyền và không phải là Admin (trong trường hợp config lỗi), thì ẩn đi
            return null;
          }

          const isActive = pathname === item.path;
          return (
            <Link
              key={item.path}
              href={item.path}
              title={collapsed ? item.label : undefined}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group relative',
                collapsed && 'justify-center px-0',
                isActive
                  ? 'bg-[#4EB5C3]/10 text-[#4EB5C3] border-r-4 border-[#4EB5C3]'
                  : 'hover:bg-slate-800 hover:text-white text-slate-400'
              )}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!collapsed && (
                <>
                  <span className="text-[13px] font-medium flex-1 truncate">{item.label}</span>
                  {!isActive && <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-50 transition-opacity" />}
                </>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User info */}
      {!collapsed && (
        <div className="p-3 border-t border-slate-800 flex-shrink-0">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="w-8 h-8 rounded-full bg-[#4EB5C3]/20 flex items-center justify-center text-xs font-bold text-[#4EB5C3] flex-shrink-0">
              {user?.fullName?.charAt(0) || 'A'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{user?.fullName || 'Quản trị viên'}</p>
              <p className="text-[10px] text-slate-500 truncate">{user?.role || 'Admin'}</p>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
