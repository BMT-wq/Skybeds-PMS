'use client';
// src/page-components/Dashboard.tsx – Nâng cấp: dữ liệu thực từ API

import React, { useState, useEffect } from 'react';
import {
  Users, BedDouble, TrendingUp, DollarSign,
  ArrowUpRight, ArrowDownRight, Calendar,
  CheckCircle, Clock, AlertTriangle, LogIn
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Badge } from '@/components/ui/Badge';

// ─── Stat Card ────────────────────────────────────────────────
const StatCard = ({ title, value, trend, icon: Icon, colorClass, loading }: any) => (
  <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all duration-200">
    <div className="flex justify-between items-start mb-4">
      <div className={cn('p-3 rounded-xl', colorClass)}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div className={cn(
        'flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full',
        trend > 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
      )}>
        {trend > 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
        {Math.abs(trend)}%
      </div>
    </div>
    {loading ? (
      <div className="h-8 w-24 bg-slate-100 rounded animate-pulse" />
    ) : (
      <div>
        <p className="text-slate-500 text-sm font-medium">{title}</p>
        <h3 className="text-2xl font-bold text-slate-900 mt-1">{value}</h3>
      </div>
    )}
  </div>
);

// ─── Mini progress bar ────────────────────────────────────────
const OccupancyBar = ({ label, value, max, color }: any) => (
  <div>
    <div className="flex justify-between text-xs mb-1">
      <span className="text-slate-600 font-medium">{label}</span>
      <span className="text-slate-500">{value}/{max}</span>
    </div>
    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, (value / max) * 100)}%`, transition: 'width 0.8s ease' }} />
    </div>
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
    // Gọi 4 API song song khi load Dashboard
    Promise.all([
      fetch('/api/bookings').then(r => r.json()),
      fetch('/api/rooms').then(r => r.json()),
      fetch('/api/housekeeping').then(r => r.json()),
      fetch('/api/cashier').then(r => r.json()),
    ]).then(([b, r, h, c]) => {
      setBookings(b.data || []);
      setRooms(r.data || []);
      setHousekeeping(h.data || []);
      setCashier(c.data || []);
    }).catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  // ── Tính toán KPI từ dữ liệu thực ──
  const stats = React.useMemo(() => {
    const totalBookings  = bookings.length;
    const occupiedRooms  = rooms.filter(r => r.status === 'Có khách' || r['Current Status'] === 'Occupied').length;
    const totalRooms     = rooms.length || 1;
    const occupancy      = totalRooms > 0 ? ((occupiedRooms / totalRooms) * 100).toFixed(1) : '0';
    const totalRevenue   = cashier.filter(i => i.status === 'Đã thanh toán').reduce((s, i) => s + (i.totalAmount || 0), 0);
    const pendingHK      = housekeeping.filter(h => h.status !== 'Hoàn thành').length;
    const activeGuests   = bookings.filter(b => b.status === 'Đã nhận phòng').length;

    return { totalBookings, occupiedRooms, totalRooms, occupancy, totalRevenue, pendingHK, activeGuests };
  }, [bookings, rooms, housekeeping, cashier]);

  // ── Hoạt động gần đây: 5 booking mới nhất ──
  const recentActivity = bookings.slice(0, 5);

  // ── Phân loại phòng theo trạng thái ──
  const roomStatusMap = React.useMemo(() => {
    const statuses: Record<string, number> = {};
    rooms.forEach(r => {
      const s = r.status || r['Current Status'] || 'Khác';
      statuses[s] = (statuses[s] || 0) + 1;
    });
    return statuses;
  }, [rooms]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tổng quan hệ thống</h1>
          <p className="text-slate-500 text-sm mt-1">
            Dữ liệu thời gian thực •{' '}
            <span className="text-emerald-600 font-medium">● Live</span>
          </p>
        </div>
        <div className="flex gap-3">
          <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors shadow-sm">
            <Calendar className="w-4 h-4" />
            Hôm nay
          </button>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-[#4EB5C3] text-white rounded-xl text-sm font-semibold hover:bg-[#3da4b2] transition-colors shadow-sm shadow-[#4EB5C3]/20"
          >
            Làm mới
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard title="Tổng đặt phòng"   value={loading ? '...' : stats.totalBookings}   trend={8.5}  icon={Calendar}    colorClass="bg-[#4EB5C3]" loading={loading} />
        <StatCard title="Tổng doanh thu"   value={loading ? '...' : `${(stats.totalRevenue/1e6).toFixed(1)}M ₫`} trend={12.2} icon={DollarSign}  colorClass="bg-emerald-500" loading={loading} />
        <StatCard title="Khách đang ở"     value={loading ? '...' : stats.activeGuests}     trend={-2.1} icon={Users}       colorClass="bg-orange-500" loading={loading} />
        <StatCard title="Công suất phòng"  value={loading ? '...' : `${stats.occupancy}%`}  trend={5.4}  icon={BedDouble}   colorClass="bg-violet-500" loading={loading} />
      </div>

      {/* Body */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Cột trái: trạng thái phòng + buồng phòng */}
        <div className="space-y-5">

          {/* Room status */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-4">Trạng thái phòng</h3>
            {loading ? (
              <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-4 bg-slate-100 rounded animate-pulse" />)}</div>
            ) : (
              <div className="space-y-3">
                {Object.entries(roomStatusMap).map(([status, count]) => (
                  <OccupancyBar
                    key={status}
                    label={status}
                    value={count}
                    max={stats.totalRooms}
                    color={
                      status === 'Có khách' || status === 'Occupied' ? 'bg-[#4EB5C3]' :
                      status === 'Trống'    || status === 'Vacant'   ? 'bg-emerald-400' :
                      status === 'Bảo trì'  || status === 'Maintenance' ? 'bg-red-400' :
                      'bg-amber-400'
                    }
                  />
                ))}
                <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 flex justify-between">
                  <span>Tổng: {stats.totalRooms} phòng</span>
                  <span className="text-[#4EB5C3] font-semibold">{stats.occupancy}% có khách</span>
                </div>
              </div>
            )}
          </div>

          {/* Buồng phòng cần xử lý */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900">Buồng phòng</h3>
              <span className="text-xs bg-amber-100 text-amber-700 font-bold px-2 py-0.5 rounded-full">
                {stats.pendingHK} chờ xử lý
              </span>
            </div>
            <div className="space-y-2">
              {loading ? (
                [1,2,3].map(i => <div key={i} className="h-10 bg-slate-50 rounded-lg animate-pulse" />)
              ) : (
                housekeeping.filter(h => h.status !== 'Hoàn thành').slice(0, 4).map((h: any) => (
                  <div key={h.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors">
                    <div className={cn(
                      'w-2 h-2 rounded-full flex-shrink-0',
                      h.priority === 'Khẩn cấp' ? 'bg-red-500' : h.priority === 'Cao' ? 'bg-amber-500' : 'bg-slate-400'
                    )} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 truncate">Phòng {h.room} – {h.task}</p>
                      <p className="text-[10px] text-slate-500">{h.assignedTo}</p>
                    </div>
                    <Badge label={h.priority} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Cột giữa + phải: Hoạt động & Đặt phòng gần đây */}
        <div className="lg:col-span-2 space-y-5">

          {/* Cards nhanh */}
          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: CheckCircle, label: 'Đã thanh toán', value: cashier.filter(c => c.status === 'Đã thanh toán').length, color: 'text-emerald-500 bg-emerald-50' },
              { icon: Clock,       label: 'Chờ thanh toán', value: cashier.filter(c => c.status !== 'Đã thanh toán').length, color: 'text-amber-500 bg-amber-50' },
              { icon: LogIn,       label: 'Check-in hôm nay', value: bookings.filter(b => b.status === 'Đã xác nhận').length, color: 'text-blue-500 bg-blue-50' },
              { icon: AlertTriangle, label: 'Cần bảo trì', value: rooms.filter(r => r.status === 'Bảo trì').length, color: 'text-red-500 bg-red-50' },
            ].map((card, i) => (
              <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3 shadow-sm">
                <div className={cn('p-2.5 rounded-xl', card.color)}>
                  <card.icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900">{loading ? '—' : card.value}</p>
                  <p className="text-xs text-slate-500">{card.label}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Bảng đặt phòng gần nhất */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-900">Đặt phòng gần đây</h3>
              <a href="/booking/search" className="text-xs font-semibold text-[#4EB5C3] hover:underline">Xem tất cả →</a>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full table-dense">
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Khách</th>
                    <th>Phòng</th>
                    <th>Ngày đến</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i}>
                        {[1,2,3,4,5].map(j => (
                          <td key={j}><div className="h-3 bg-slate-100 rounded animate-pulse" /></td>
                        ))}
                      </tr>
                    ))
                  ) : recentActivity.length === 0 ? (
                    <tr><td colSpan={5} className="py-8 text-center text-slate-400 text-sm">Chưa có dữ liệu</td></tr>
                  ) : recentActivity.map((b: any) => (
                    <tr key={b.id} className="group hover:bg-slate-50 transition-colors">
                      <td className="font-semibold text-[#4EB5C3] text-xs">{b.id}</td>
                      <td className="font-medium text-slate-900">{b.guestName ?? b['Guest Name'] ?? '—'}</td>
                      <td className="text-slate-600">{b.room ?? b['Room Number'] ?? '—'}</td>
                      <td className="text-slate-500">{b.checkIn ?? b['Check In'] ?? '—'}</td>
                      <td><Badge label={b.status ?? b['Reservation Status'] ?? '—'} /></td>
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
