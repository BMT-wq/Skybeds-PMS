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
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';

// ─── Stat Card ────────────────────────────────────────────────
const StatCard = ({ title, value, trend, icon: Icon, colorClass, loading }: any) => (
  <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all duration-200">
    <div className="flex justify-between items-start mb-4">
      <div className={cn('p-3 rounded-xl', colorClass)}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      {/* Logic Chỉ báo xu hướng */}
      {trend === 0 || trend === null || trend === undefined ? (
        <span className="text-[10px] font-medium text-slate-400 bg-slate-50 px-2 py-1 rounded-full border border-slate-100">
          Chưa đủ dữ liệu so sánh
        </span>
      ) : (
        <div className={cn(
          'flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full',
          trend > 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
        )}>
          {trend > 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
          {Math.abs(trend)}%
        </div>
      )}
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

// ─── Dashboard chính ──────────────────────────────────────────
export const Dashboard: React.FC = () => {
  const [bookings,     setBookings]     = useState<any[]>([]);
  const [rooms,        setRooms]        = useState<any[]>([]);
  const [housekeeping, setHousekeeping] = useState<any[]>([]);
  const [cashier,      setCashier]      = useState<any[]>([]);
  const [loading,      setLoading]      = useState(true);

  useEffect(() => {
    // Kết nối trực tiếp vào Firestore thay vì gọi API ảo bị lỗi 404
    import('firebase/firestore').then(({ collection, onSnapshot, query, orderBy }) => {
      import('@/lib/firebase').then(({ db }) => {
        let isMounted = true;
        
        const unsubRes = onSnapshot(query(collection(db, 'reservations'), orderBy('createdAt', 'desc')), (snap) => {
          if (isMounted) setBookings(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });

        const unsubRooms = onSnapshot(collection(db, 'rooms'), (snap) => {
          if (isMounted) setRooms(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });

        const unsubHK = onSnapshot(collection(db, 'housekeeping_tasks'), (snap) => {
          if (isMounted) setHousekeeping(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });

        const unsubInvoices = onSnapshot(collection(db, 'invoices'), (snap) => {
          if (isMounted) setCashier(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });

        if (isMounted) setLoading(false);

        return () => {
          isMounted = false;
          unsubRes();
          unsubRooms();
          unsubHK();
          unsubInvoices();
        };
      });
    }).catch(console.error);
  }, []);

  // ── Tính toán KPI từ dữ liệu thực Firebase ──
  const stats = React.useMemo(() => {
    const totalBookings  = bookings.length;
    
    // Tính số phòng có khách bằng cách quét các booking đang Checked-in
    const occupiedRooms  = rooms.filter(r => {
      const isOccupied = bookings.some(b => {
        if (b.trang_thai_booking !== 'Checked-in' && b.status !== 'Đã nhận phòng') return false;
        const bRoom = b.so_phong || b.ma_phong || b.room || b['Room Number'];
        const rRoom = r.so_phong || r.ma_phong || r.room;
        return bRoom && rRoom && String(bRoom).trim() === String(rRoom).trim();
      });
      return isOccupied || r.trang_thai_vat_ly === 'Occupied' || r.trang_thai === 'Có khách';
    }).length;
    
    const totalRooms     = rooms.length || 1; // Tránh chia cho 0
    const occupancy      = totalRooms > 0 ? ((occupiedRooms / totalRooms) * 100).toFixed(1) : '0';
    
    // Tính tổng doanh thu từ hóa đơn Đã thanh toán
    const totalRevenue   = cashier
      .filter(i => i.trang_thai === 'Đã thanh toán' || i.status === 'Đã thanh toán')
      .reduce((s, i) => s + (Number(i.tong_cong || i.tong_tien || i.totalAmount) || 0), 0);
      
    const pendingHK      = housekeeping.filter(h => h.trang_thai !== 'Hoàn thành' && h.status !== 'Hoàn thành').length;
    const activeGuests   = bookings.filter(b => b.trang_thai_booking === 'Checked-in' || b.status === 'Đã nhận phòng').length;

    // Các thẻ nhanh (Quick Cards)
    const paidInvoices   = cashier.filter(c => c.trang_thai === 'Đã thanh toán' || c.status === 'Đã thanh toán').length;
    const pendingInvoices= cashier.filter(c => c.trang_thai !== 'Đã thanh toán' && c.status !== 'Đã thanh toán').length;
    const checkinToday   = bookings.filter(b => b.trang_thai_booking === 'Confirmed' || b.status === 'Đã xác nhận' || b.trang_thai_booking === 'Checked-in').length;
    const maintenance    = rooms.filter(r => r.trang_thai_vat_ly === 'Maintenance' || r.trang_thai === 'Bảo trì' || r.status === 'Bảo trì').length;

    return { totalBookings, occupiedRooms, totalRooms: rooms.length, occupancy, totalRevenue, pendingHK, activeGuests, paidInvoices, pendingInvoices, checkinToday, maintenance };
  }, [bookings, rooms, housekeeping, cashier]);

  // ── Hoạt động gần đây: 5 booking mới nhất ──
  const recentActivity = bookings.slice(0, 5);

  // ── Dữ liệu Recharts (Trạng thái phòng) ──
  const chartData = React.useMemo(() => {
    const map: Record<string, number> = { 'Có khách': 0, 'Đang dọn': 0, 'Bảo trì': 0, 'Trống': 0 };
    rooms.forEach(r => {
      // Ưu tiên trạng thái thực tế từ booking
      const isOccupied = bookings.some(b => {
        if (b.trang_thai_booking !== 'Checked-in' && b.status !== 'Đã nhận phòng') return false;
        const bRoom = b.so_phong || b.ma_phong || b.room || b['Room Number'];
        const rRoom = r.so_phong || r.ma_phong || r.room;
        return bRoom && rRoom && String(bRoom).trim() === String(rRoom).trim();
      });
      
      const s = isOccupied ? 'Occupied' : (r.trang_thai_vat_ly || r.trang_thai || r.status || 'Trống');
      
      if (s === 'Có khách' || s === 'Occupied') map['Có khách']++;
      else if (s === 'Đang dọn' || s === 'Cleaning' || s === 'Dirty') map['Đang dọn']++;
      else if (s === 'Bảo trì' || s === 'Maintenance') map['Bảo trì']++;
      else map['Trống']++; // Available
    });

    return [
      { name: 'Có khách', value: map['Có khách'], color: '#ef4444' }, // Đỏ
      { name: 'Đang dọn', value: map['Đang dọn'], color: '#eab308' }, // Vàng
      { name: 'Bảo trì',  value: map['Bảo trì'],  color: '#9ca3af' }, // Xám
      { name: 'Trống',    value: map['Trống'],    color: '#22c55e' }  // Xanh lá
    ];
  }, [rooms, bookings]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900">Tổng quan hệ thống</h1>
          <p className="text-slate-500 text-sm mt-1">
            Dữ liệu thời gian thực •{' '}
            <span className="text-emerald-600 font-medium animate-pulse">● Live</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-3 items-center w-full md:w-auto">
          {/* Quick Booking Button */}
          <button 
            onClick={() => window.location.href = '/booking/search'}
            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-teal-500 to-blue-500 text-white rounded-xl text-sm font-bold hover:shadow-lg hover:from-teal-400 hover:to-blue-400 transition-all shadow-md transform hover:-translate-y-0.5"
          >
            ⚡ Đặt phòng nhanh
          </button>
          
          <div className="h-8 w-px bg-slate-200 hidden sm:block"></div>

          <div className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 shadow-sm select-none">
            <Calendar className="w-4 h-4 text-[#4EB5C3]" />
            <span className="capitalize">
              {new Intl.DateTimeFormat('vi-VN', {
                weekday: 'long',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
              }).format(new Date())}
            </span>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-[#4EB5C3] text-white rounded-xl text-sm font-semibold hover:bg-[#3da4b2] transition-colors shadow-sm shadow-[#4EB5C3]/20"
          >
            Làm mới
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard title="Tổng đặt phòng"   value={loading ? '...' : stats.totalBookings}   trend={0}  icon={Calendar}    colorClass="bg-[#4EB5C3]" loading={loading} />
        <StatCard 
          title="Tổng doanh thu"   
          value={loading ? '...' : `${Intl.NumberFormat('vi-VN').format(stats.totalRevenue)} ₫`} 
          trend={0} 
          icon={DollarSign}  
          colorClass="bg-emerald-500" 
          loading={loading} 
        />
        <StatCard title="Khách đang ở"     value={loading ? '...' : stats.activeGuests}     trend={0} icon={Users}       colorClass="bg-orange-500" loading={loading} />
        <StatCard title="Công suất phòng"  value={loading ? '...' : `${stats.occupancy}%`}  trend={0}  icon={BedDouble}   colorClass="bg-violet-500" loading={loading} />
      </div>

      {/* Body */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Cột trái: trạng thái phòng + buồng phòng */}
        <div className="space-y-5">

          {/* Room status - Donut Chart */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col items-center">
            <h3 className="text-sm font-bold text-slate-900 mb-4 self-start">Trạng thái phòng</h3>
            {loading ? (
              <div className="w-32 h-32 rounded-full border-4 border-slate-100 border-t-[#4EB5C3] animate-spin my-8" />
            ) : (
              <div className="w-full flex flex-col items-center">
                <div className="h-56 w-full relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        innerRadius={65}
                        outerRadius={90}
                        paddingAngle={4}
                        dataKey="value"
                        stroke="none"
                      >
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(value: number) => [`${value} phòng`, 'Số lượng']}
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Center Text */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-2xl font-bold text-slate-800">{stats.totalRooms}</span>
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider">Tổng phòng</span>
                  </div>
                </div>

                {/* Legend */}
                <div className="grid grid-cols-2 gap-x-6 gap-y-3 mt-4 w-full px-4">
                  {chartData.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: item.color }} />
                        <span className="text-slate-600 font-medium">{item.name}</span>
                      </div>
                      <span className="font-bold text-slate-900">{item.value}</span>
                    </div>
                  ))}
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
              ) : housekeeping.filter(h => h.trang_thai !== 'Hoàn thành' && h.status !== 'Hoàn thành').length === 0 ? (
                <div className="text-center py-4 text-slate-400 text-sm">Không có nhiệm vụ</div>
              ) : (
                housekeeping.filter(h => h.trang_thai !== 'Hoàn thành' && h.status !== 'Hoàn thành').slice(0, 4).map((h: any) => (
                  <div key={h.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors">
                    <div className={cn(
                      'w-2 h-2 rounded-full flex-shrink-0',
                      h.muc_do_uu_tien === 'Khẩn cấp' || h.priority === 'Khẩn cấp' ? 'bg-red-500' : 
                      h.muc_do_uu_tien === 'Cao' || h.priority === 'Cao' ? 'bg-amber-500' : 'bg-slate-400'
                    )} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 truncate">Phòng {h.ma_phong || h.so_phong || h.room} – {h.nhiem_vu || h.task}</p>
                      <p className="text-[10px] text-slate-500">{h.nhan_vien || h.assignedTo || 'Chưa phân công'}</p>
                    </div>
                    <Badge label={h.muc_do_uu_tien || h.priority || 'Bình thường'} />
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
              { icon: CheckCircle, label: 'Đã thanh toán', value: stats.paidInvoices, color: 'text-emerald-500 bg-emerald-50' },
              { icon: Clock,       label: 'Chờ thanh toán', value: stats.pendingInvoices, color: 'text-amber-500 bg-amber-50' },
              { icon: LogIn,       label: 'Check-in hôm nay', value: stats.checkinToday, color: 'text-blue-500 bg-blue-50' },
              { icon: AlertTriangle, label: 'Cần bảo trì', value: stats.maintenance, color: 'text-red-500 bg-red-50' },
            ].map((card, i) => (
              <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3 shadow-sm hover:shadow-md transition-shadow">
                <div className={cn('p-2.5 rounded-xl', card.color)}>
                  <card.icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900">{loading ? '—' : card.value}</p>
                  <p className="text-xs text-slate-500 font-medium">{card.label}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Bảng đặt phòng gần nhất */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-900">Đặt phòng gần đây</h3>
              <a href="/booking/search" className="text-xs font-semibold text-[#4EB5C3] hover:underline flex items-center gap-1">
                Xem tất cả <ArrowUpRight className="w-3 h-3" />
              </a>
            </div>
            <div className="overflow-x-auto w-full">
              <table className="min-w-full whitespace-nowrap table-dense">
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
                      <td className="font-semibold text-[#4EB5C3] text-xs">{b.ma_booking || b.id}</td>
                      <td className="font-medium text-slate-900">{b.ho_ten_khach || b.guestName || b['Guest Name'] || '—'}</td>
                      <td className="text-slate-600 font-medium">{b.so_phong || b.ma_phong || b.room || b['Room Number'] || '—'}</td>
                      <td className="text-slate-500 text-xs">{b.ngay_den || b.ngay_nhan_phong || b.checkIn || b['Check In'] || '—'}</td>
                      <td><Badge label={b.trang_thai_booking || b.status || b['Reservation Status'] || '—'} /></td>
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
