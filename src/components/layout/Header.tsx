"use client";
// src/components/layout/Header.tsx – Phiên bản nâng cấp
// Thêm: search chức năng, avatar dropdown với logout, nút settings

import React, { useState, useRef, useEffect } from 'react';
import { Bell, Search, User, LogOut, Settings, ChevronDown, X, Menu, Hotel, ExternalLink } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { isStaff } from '@/lib/auth';

interface HeaderProps {
  onOpenMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu }) => {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  // Notification states
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const [pendingHK, setPendingHK] = useState(0);
  const [arrivals, setArrivals] = useState(0);

  const totalNotifs = pendingHK + arrivals;

  // Firebase Real-time listeners for Notifications
  useEffect(() => {
    let unsubHK = () => {};
    let unsubRes = () => {};

    import('firebase/firestore').then(({ collection, onSnapshot }) => {
      import('@/lib/firebase').then(({ db }) => {
        const today = new Date().toISOString().split('T')[0];
        
        // 1. Lắng nghe nhiệm vụ buồng phòng chờ xử lý
        unsubHK = onSnapshot(collection(db, 'housekeeping_tasks'), (snap) => {
          const count = snap.docs.filter(d => {
             const data = d.data();
             return data.trang_thai !== 'Hoàn thành' && data.status !== 'Hoàn thành';
          }).length;
          setPendingHK(count);
        });

        // 2. Lắng nghe khách đến hôm nay (Arrivals)
        unsubRes = onSnapshot(collection(db, 'reservations'), (snap) => {
          const count = snap.docs.filter(d => {
             const data = d.data();
             return (data.trang_thai_booking === 'Confirmed' || data.trang_thai_booking === 'Đã xác nhận') && 
                    (data.ngay_den === today || data.checkIn === today || data.ngay_nhan_phong === today);
          }).length;
          setArrivals(count);
        });
      });
    }).catch(console.error);

    return () => {
      unsubHK();
      unsubRes();
    };
  }, []);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleSearch = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      router.push(`/booking/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
    }
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 md:px-6 sticky top-0 z-40 flex-shrink-0">
      {/* Hamburger Menu & Logo (Mobile Only) */}
      <div className="flex items-center gap-3 lg:hidden mr-2">
        <button 
          onClick={onOpenMobileMenu}
          className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <Menu className="w-6 h-6" />
        </button>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-[#4EB5C3] rounded-lg flex items-center justify-center flex-shrink-0">
            <Hotel className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-bold text-slate-900 tracking-tight hidden sm:block">Skybeds</span>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center gap-4 flex-1">
        <div className="relative w-full max-w-sm hidden md:block">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={handleSearch}
            placeholder="Tìm kiếm... (Enter để tìm)"
            className="w-full pl-9 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4EB5C3]/20 focus:border-[#4EB5C3]/40 transition-all"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-2">
        {/* Bell */}
        <div className="relative" ref={notifRef}>
          <button 
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className="p-2.5 text-slate-500 hover:bg-slate-100 rounded-xl transition-colors relative"
          >
            <Bell className="w-5 h-5" />
            {totalNotifs > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 bg-red-500 text-white text-[10px] font-bold rounded-full border-2 border-white flex items-center justify-center animate-in zoom-in duration-300">
                {totalNotifs}
              </span>
            )}
          </button>

          {/* Notifications Dropdown */}
          {notificationsOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden animate-in slide-in-from-top-2 duration-200">
              <div className="px-4 py-3 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                <p className="text-sm font-bold text-slate-900">Thông báo ({totalNotifs})</p>
                <button onClick={() => setNotificationsOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {totalNotifs === 0 ? (
                  <div className="p-6 text-center text-slate-500 text-sm">Không có thông báo mới</div>
                ) : (
                  <div className="py-2">
                    {arrivals > 0 && (
                      <div 
                        onClick={() => { setNotificationsOpen(false); router.push('/reception'); }}
                        className="px-4 py-3 hover:bg-blue-50 cursor-pointer transition-colors border-l-2 border-blue-500"
                      >
                        <p className="text-sm font-bold text-slate-900">Khách đến hôm nay</p>
                        <p className="text-xs text-slate-500 mt-0.5">Có {arrivals} khách hàng dự kiến nhận phòng trong hôm nay.</p>
                      </div>
                    )}
                    {pendingHK > 0 && (
                      <div 
                        onClick={() => { setNotificationsOpen(false); router.push('/housekeeping'); }}
                        className="px-4 py-3 hover:bg-amber-50 cursor-pointer transition-colors border-l-2 border-amber-500"
                      >
                        <p className="text-sm font-bold text-slate-900">Nhiệm vụ buồng phòng</p>
                        <p className="text-xs text-slate-500 mt-0.5">Có {pendingHK} yêu cầu dọn phòng đang chờ xử lý.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
              {totalNotifs > 0 && (
                <div className="p-2 border-t border-slate-100 bg-slate-50">
                  <button onClick={() => setNotificationsOpen(false)} className="w-full py-2 text-xs font-semibold text-[#4EB5C3] hover:bg-[#4EB5C3]/10 rounded-lg transition-colors">
                    Đánh dấu đã đọc
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Chuyển nhanh sang trang khách */}
        {isStaff(user?.role) && (
          <button
            onClick={() => router.push('/')}
            className="p-2.5 text-slate-500 hover:bg-slate-100 rounded-xl transition-colors"
            title="Vào trang khách"
          >
            <ExternalLink className="w-5 h-5" />
          </button>
        )}

        {/* Settings */}
        <button
          onClick={() => router.push('/category/rates')}
          className="p-2.5 text-slate-500 hover:bg-slate-100 rounded-xl transition-colors"
          title="Cài đặt danh mục & giá"
        >
          <Settings className="w-5 h-5" />
        </button>

        {/* Divider */}
        <div className="w-px h-8 bg-slate-200 mx-1" />

        {/* Avatar dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl hover:bg-slate-100 transition-colors group"
          >
            <div className="w-8 h-8 rounded-full bg-[#4EB5C3]/10 flex items-center justify-center text-[#4EB5C3] font-bold text-sm">
              {user?.fullName?.charAt(0) || 'A'}
            </div>
            <div className="text-left hidden sm:block">
              <p className="text-xs font-semibold text-slate-900 truncate max-w-[120px]">{user?.fullName || 'Quản trị viên'}</p>
              <p className="text-[10px] text-slate-500">{user?.role || 'Admin'}</p>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Dropdown menu */}
          {dropdownOpen && (
            <div className="absolute right-0 top-full mt-2 w-52 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-900 truncate">{user?.fullName || 'Quản trị viên'}</p>
                <p className="text-[11px] text-slate-500 truncate">{user?.email || 'admin@skybeds.com'}</p>
              </div>
              <div className="py-1">
                <button
                  onClick={() => { setDropdownOpen(false); router.push('/admin/users'); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <User className="w-4 h-4 text-slate-400" />
                  Quản lý tài khoản
                </button>
                <button
                  onClick={() => { setDropdownOpen(false); logout(); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Đăng xuất
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
