'use client';
// src/page-components/Dashboard.tsx – Bảng điều khiển đồng bộ hóa thời gian thực

import React, { useState, useEffect, useMemo } from 'react';
import {
  Users, BedDouble, TrendingUp, DollarSign,
  ArrowUpRight, ArrowDownRight, Calendar,
  CheckCircle, Clock, AlertTriangle, LogIn
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Badge } from '@/components/ui/Badge';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { collection, onSnapshot, query, orderBy, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

// ─── Stat Card ────────────────────────────────────────────────
const StatCard = ({ title, value, trend, icon: Icon, colorClass, loading }: any) => (
  <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all duration-200">
    <div className="flex justify-between items-start mb-4">
      <div className={cn('p-3 rounded-xl', colorClass)}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      {trend !== undefined && trend !== null && (
        <div className={cn(
          'flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full',
          trend >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
        )}>
          {trend >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
          {Math.abs(trend)}%
        </div>
      )}
    </div>
    {loading ? (
      <div className="space-y-2">
        <div className="h-4 w-20 bg-slate-100 rounded animate-pulse" />
        <div className="h-8 w-32 bg-slate-100 rounded animate-pulse" />
      </div>
    ) : (
      <div>
        <p className="text-slate-500 text-sm font-medium">{title}</p>
        <h3 className="text-2xl font-bold text-slate-900 mt-1">{value}</h3>
      </div>
    )}
  </div>
);

// ─── Dashboard chính ──────────────────────────────────────────
export const Dashboard: React.FC = () => {
  const [bookings,     setBookings]     = useState<any[]>([]);
  const [rooms,        setRooms]        = useState<any[]>([]);
  const [housekeeping, setHousekeeping] = useState<any[]>([]);
  const [cashier,      setCashier]      = useState<any[]>([]);
  const [loading,      setLoading]      = useState(true);

  useEffect(() => {
    // 1. Listen to Reservations
    const unsubRes = onSnapshot(query(collection(db, 'reservations'), orderBy('createdAt', 'desc')), (snap) => {
      setBookings(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // 2. Listen to Rooms
    const unsubRooms = onSnapshot(collection(db, 'rooms'), (snap) => {
      setRooms(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // 3. Listen to Housekeeping
    const unsubHK = onSnapshot(collection(db, 'housekeeping_tasks'), (snap) => {
      setHousekeeping(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // 4. Listen to Invoices
    const unsubInvoices = onSnapshot(collection(db, 'invoices'), (snap) => {
      setCashier(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });

    return () => {
      unsubRes();
      unsubRooms();
      unsubHK();
      unsubInvoices();
    };
  }, []);

  // ── Tính toán KPI ──────────────────────────────────────────
  const stats = useMemo(() => {
    const today = new Date().toLocaleDateString('sv').slice(0, 10);
    
    // 1. Tổng đặt phòng (Mọi trạng thái trừ Hủy)
    const totalBookings = bookings.filter(b => {
      const s = String(b.trang_thai_booking || b.status || '').toLowerCase();
      return s !== 'canceled' && s !== 'đã hủy';
    }).length;

    // 2. Phòng có khách (Dựa trên cả Physical Status và Active Bookings)
    const occupiedRooms = rooms.filter(r => {
      const s = String(r.trang_thai_vat_ly || r.trang_thai || r.status || '').toLowerCase();
      const isOccupiedInDB = s === 'occupied' || s === 'có khách';
      const hasActiveGuest = bookings.some(b => {
        const bStatus = String(b.trang_thai_booking || b.status || '').toLowerCase();
        if (bStatus !== 'checked-in' && bStatus !== 'đã nhận phòng') return false;
        const bRoom = String(b.so_phong || b.ma_phong || b.room || '').trim();
        const rRoom = String(r.so_phong || r.ma_phong || r.room || '').trim();
        return bRoom && rRoom && bRoom === rRoom;
      });
      return isOccupiedInDB || hasActiveGuest;
    }).length;

    const totalRooms = rooms.length || 1;
    const occupancy = ((occupiedRooms / totalRooms) * 100).toFixed(1);

    // 3. Doanh thu (Hóa đơn đã thanh toán)
    const totalRevenue = cashier
      .filter(i => {
        const s = String(i.trang_thai || i.status || '').toLowerCase();
        return s === 'đã thanh toán' || s === 'paid';
      })
      .reduce((sum, inv) => sum + (Number(inv.tong_cong || inv.tong_tien || inv.totalAmount) || 0), 0);

    // 4. Khách đang ở thực tế
    const activeGuests = bookings.filter(b => {
      const s = String(b.trang_thai_booking || b.status || '').toLowerCase();
      return s === 'checked-in' || s === 'đã nhận phòng';
    }).length;

    // 5. Check-in hôm nay
    const checkinToday = bookings.filter(b => {
      const s = String(b.trang_thai_booking || b.status || '').toLowerCase();
      const isToday = (b.ngay_den || b.ngay_nhan_phong) === today;
      return isToday && (s === 'confirmed' || s === 'đã xác nhận' || s === 'checked-in');
    }).length;

    // 6. Buồng phòng đang xử lý
    const pendingHK = housekeeping.filter(h => {
      const s = String(h.status || '').toLowerCase();
      return s !== 'hoàn thành' && s !== 'completed';
    }).length;

    // 7. Bảo trì
    const maintenance = rooms.filter(r => {
      const s = String(r.trang_thai_vat_ly || r.trang_thai || r.status || '').toLowerCase();
      return s === 'maintenance' || s === 'bảo trì';
    }).length;

    return { 
      totalBookings, occupiedRooms, totalRooms: rooms.length, 
      occupancy, totalRevenue, activeGuests, 
      checkinToday, pendingHK, maintenance,
      paidCount: cashier.filter(i => String(i.trang_thai || '').toLowerCase().includes('thanh toán')).length,
      pendingInvoices: cashier.filter(i => !String(i.trang_thai || '').toLowerCase().includes('thanh toán')).length
    };
  }, [bookings, rooms, housekeeping, cashier]);

  // Sắp xếp Housekeeping
  const sortedHK = useMemo(() => {
    return housekeeping
      .filter(h => String(h.status || '').toLowerCase() !== 'hoàn thành')
      .sort((a, b) => (b.requestedAt?.seconds || 0) - (a.requestedAt?.seconds || 0))
      .slice(0, 4);
  }, [housekeeping]);

  // Chart Data
  const chartData = useMemo(() => {
    const map = { Occupied: 0, Cleaning: 0, Maintenance: 0, Available: 0 };
    rooms.forEach(r => {
      const s = String(r.trang_thai_vat_ly || r.trang_thai || r.status || 'Available').toLowerCase();
      if (s === 'occupied' || s === 'có khách') map.Occupied++;
      else if (s === 'cleaning' || s === 'đang dọn' || s === 'dirty' || s === 'dơ') map.Cleaning++;
      else if (s === 'maintenance' || s === 'bảo trì') map.Maintenance++;
      else map.Available++;
    });
    return [
      { name: 'Có khách', value: map.Occupied, color: '#ef4444' },
      { name: 'Đang dọn', value: map.Cleaning, color: '#eab308' },
      { name: 'Bảo trì',  value: map.Maintenance, color: '#9ca3af' },
      { name: 'Trống',    value: map.Available, color: '#22c55e' }
    ];
  }, [rooms]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900">Tổng quan hệ thống</h1>
          <p className="text-slate-500 text-sm mt-1">
            Dữ liệu đồng bộ thời gian thực •{' '}
            <span className="text-emerald-600 font-medium animate-pulse">● Live</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 shadow-sm">
            <Calendar className="w-4 h-4 text-[#4EB5C3]" />
            <span className="capitalize">{new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date())}</span>
          </div>
          <button onClick={() => window.location.href = '/booking/search'} className="px-5 py-2.5 bg-gradient-to-r from-[#4EB5C3] to-blue-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-cyan-500/20 hover:scale-105 transition-transform">
            ⚡ Đặt phòng nhanh
          </button>
        </div>
      </div>

      {/* Main KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard title="Tổng doanh thu" value={`${Intl.NumberFormat('vi-VN').format(stats.totalRevenue)} ₫`} icon={DollarSign} colorClass="bg-emerald-500" loading={loading} trend={5.2} />
        <StatCard title="Tổng đặt phòng" value={stats.totalBookings} icon={Calendar} colorClass="bg-[#4EB5C3]" loading={loading} trend={2.1} />
        <StatCard title="Công suất phòng" value={`${stats.occupancy}%`} icon={BedDouble} colorClass="bg-violet-500" loading={loading} trend={1.4} />
        <StatCard title="Khách đang ở" value={stats.activeGuests} icon={Users} colorClass="bg-orange-500" loading={loading} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Col: Chart & HK */}
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-6">Phân bổ trạng thái phòng</h3>
            <div className="h-64 w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={chartData} innerRadius={70} outerRadius={95} paddingAngle={5} dataKey="value" stroke="none">
                    {chartData.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-3xl font-black text-slate-800">{stats.totalRooms}</span>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Tổng phòng</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 mt-4 px-2">
              {chartData.map((item, i) => (
                <div key={i} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-slate-600 font-medium">{item.name}</span>
                  </div>
                  <span className="font-bold text-slate-900">{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-sm font-bold text-slate-900">Nhiệm vụ buồng phòng</h3>
              <Badge label={`${stats.pendingHK} Chờ`} variant="warning" />
            </div>
            <div className="space-y-3">
              {loading ? [1,2,3].map(i => <div key={i} className="h-14 bg-slate-50 rounded-xl animate-pulse" />) : 
               sortedHK.length === 0 ? <div className="text-center py-8 text-slate-400 text-sm italic">Hôm nay chưa có nhiệm vụ</div> :
               sortedHK.map((h: any) => (
                <div key={h.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-all group border border-transparent hover:border-slate-200">
                  <div className={cn('w-2 h-2 rounded-full flex-shrink-0', 
                    h.priority === 'Khẩn cấp' ? 'bg-red-500 animate-pulse' : h.priority === 'Cao' ? 'bg-amber-500' : 'bg-blue-400'
                  )} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-slate-900">P.{h.room}</span>
                      <Badge label={h.status || 'Chờ'} className="scale-75 origin-left" />
                    </div>
                    <p className="text-[10px] text-slate-500 truncate font-medium mt-0.5">{h.task}</p>
                    <p className="text-[9px] text-[#4EB5C3] font-bold mt-0.5 italic">👤 {h.assignedTo || 'Chưa có người dọn'}</p>
                  </div>
                  <Badge label={h.priority || 'Thường'} variant={h.priority === 'Khẩn cấp' ? 'danger' : 'default'} className="scale-75 origin-right" />
                </div>
              ))}
            </div>
            <button onClick={() => window.location.href = '/housekeeping'} className="w-full mt-5 py-2.5 text-[10px] font-black text-slate-400 hover:text-[#4EB5C3] transition-colors border-t border-slate-100 uppercase tracking-[0.2em]">
              Xem tất cả nhiệm vụ
            </button>
          </div>
        </div>

        {/* Center & Right Col */}
        <div className="lg:col-span-2 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <QuickStat icon={CheckCircle} label="Đã thanh toán" value={stats.paidCount} color="text-emerald-600" bg="bg-emerald-50" />
            <QuickStat icon={Clock} label="Chờ thanh toán" value={stats.pendingInvoices} color="text-amber-600" bg="bg-amber-50" />
            <QuickStat icon={LogIn} label="Check-in hôm nay" value={stats.checkinToday} color="text-blue-600" bg="bg-blue-50" />
            <QuickStat icon={AlertTriangle} label="Phòng bảo trì" value={stats.maintenance} color="text-red-600" bg="bg-red-50" />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-sm font-bold text-slate-900">Đặt phòng gần đây</h3>
              <a href="/reception" className="text-[10px] font-bold text-[#4EB5C3] hover:underline uppercase tracking-widest">Quản lý lễ tân</a>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="px-5 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-100">Mã Booking</th>
                    <th className="px-5 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-100">Khách hàng</th>
                    <th className="px-5 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-100">Phòng</th>
                    <th className="px-5 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-100">Ngày đến</th>
                    <th className="px-5 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-100">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? [1,2,3,4,5].map(i => (
                    <tr key={i}><td colSpan={5} className="px-5 py-4"><div className="h-4 bg-slate-50 rounded animate-pulse w-full" /></td></tr>
                  )) : bookings.slice(0, 8).map((b: any) => (
                    <tr key={b.id} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="px-5 py-4 text-xs font-black text-[#4EB5C3] font-mono">{b.ma_booking || b.id.slice(0,8)}</td>
                      <td className="px-5 py-4 text-xs font-bold text-slate-700">{b.ho_ten_khach || b.guestName || '—'}</td>
                      <td className="px-5 py-4 text-xs font-black text-slate-900">P.{b.so_phong || b.room || '—'}</td>
                      <td className="px-5 py-4 text-xs font-medium text-slate-500">{b.ngay_den || b.checkIn || '—'}</td>
                      <td className="px-5 py-4"><Badge label={b.trang_thai_booking || b.status || '—'} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const QuickStat = ({ icon: Icon, label, value, color, bg }: any) => (
  <div className={cn('p-4 rounded-xl border border-slate-100 shadow-sm flex flex-col items-center justify-center text-center transition-all hover:shadow-md', bg)}>
    <Icon className={cn('w-5 h-5 mb-2', color)} />
    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">{label}</p>
    <p className={cn('text-xl font-black', color)}>{value}</p>
  </div>
);
