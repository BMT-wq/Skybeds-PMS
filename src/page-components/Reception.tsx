'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { X, List, Grid, CheckCircle, Clock, BellRing, Users } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Toast, ToastState } from '@/components/ui/Toast';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, query, where, orderBy } from 'firebase/firestore';
import { Reservation, Room } from '@/types';
import { getAvailableRooms, processCheckIn } from '@/services/receptionService';

// ─────────────────────────────────────────────
// Sub-component: ArrivalsDrawer
// ─────────────────────────────────────────────
interface ArrivalsDrawerProps {
  open: boolean;
  onClose: () => void;
  arrivals: Reservation[];
  onCheckIn: (booking: Reservation) => void;
}

const ArrivalsDrawer: React.FC<ArrivalsDrawerProps> = ({ open, onClose, arrivals, onCheckIn }) => (
  <>
    {/* Overlay */}
    {open && (
      <div
        className="fixed inset-0 bg-black/30 z-40 backdrop-blur-sm"
        onClick={onClose}
      />
    )}

    {/* Drawer */}
    <div
      className={`fixed inset-y-0 right-0 w-full sm:w-[400px] bg-white shadow-2xl z-50 flex flex-col
        transform transition-transform duration-300
        ${open ? 'translate-x-0' : 'translate-x-full'}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-[#4EB5C3] to-[#3da4b2]">
        <div className="flex items-center gap-2 text-white">
          <Users className="w-5 h-5" />
          <h2 className="font-bold text-base">Khách dự kiến đến hôm nay</h2>
          <span className="ml-1 bg-white/30 text-white text-xs font-bold px-2 py-0.5 rounded-full">
            {arrivals.length}
          </span>
        </div>
        <button
          onClick={onClose}
          className="text-white/80 hover:text-white hover:bg-white/20 rounded-lg p-1.5 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {arrivals.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-3">
            <BellRing className="w-10 h-10 opacity-30" />
            <p className="text-sm font-medium">Không có khách dự kiến đến hôm nay</p>
          </div>
        ) : (
          arrivals.map((booking) => (
            <div
              key={booking.id}
              className="bg-slate-50 border border-slate-200 rounded-xl p-4 hover:border-[#4EB5C3]/50 hover:shadow-sm transition-all"
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <p className="font-bold text-slate-800 text-sm">{booking.ho_ten_khach}</p>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">{booking.ma_booking}</p>
                </div>
                <span className="text-xs font-semibold bg-indigo-50 text-indigo-600 border border-indigo-200 px-2 py-0.5 rounded-full shrink-0">
                  {booking.ma_loai_phong}
                </span>
              </div>

              <div className="flex items-center justify-between">
                {booking.so_phong ? (
                  <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                    <CheckCircle className="w-3.5 h-3.5" />
                    Phòng: {booking.so_phong}
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                    <Clock className="w-3.5 h-3.5" />
                    Chưa xếp phòng
                  </span>
                )}

                <button
                  onClick={() => { onClose(); onCheckIn(booking); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#4EB5C3] text-white hover:bg-[#3da4b2] rounded-lg text-xs font-bold transition-all shadow-sm shadow-cyan-500/20"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  Nhận phòng
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  </>
);

// ─────────────────────────────────────────────
// Sub-component: CheckInModal
// ─────────────────────────────────────────────
interface CheckInModalProps {
  open: boolean;
  onClose: () => void;
  isWalkIn: boolean;
  form: Reservation;
  setForm: React.Dispatch<React.SetStateAction<Reservation>>;
  availableRooms: Room[];
  isFetchingRooms: boolean;
  submitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

const CheckInModal: React.FC<CheckInModalProps> = ({
  open, onClose, isWalkIn, form, setForm,
  availableRooms, isFetchingRooms, submitting, onSubmit,
}) => {
  if (!open) return null;

  // Smart Room Assignment:
  // - If booking already has so_phong → lock (disabled)
  // - If booking has ma_loai_phong only → filter availableRooms by that type → open select
  const hasPreAssignedRoom = !isWalkIn && !!form.so_phong;
  const filteredRooms = isWalkIn
    ? availableRooms
    : availableRooms.filter(r => r.ma_loai_phong === form.ma_loai_phong);

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={isWalkIn ? 'Walk-in: Nhận phòng mới' : 'Xác nhận Nhận phòng (Pre-booked)'}
      size="lg"
    >
      <form onSubmit={onSubmit} className="space-y-5">
        {/* THÔNG TIN KHÁCH */}
        <div>
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Thông tin khách hàng &amp; Định danh
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">
                Họ tên khách *
              </label>
              <input
                required
                disabled={!isWalkIn}
                value={form.ho_ten_khach}
                onChange={e => setForm(p => ({ ...p, ho_ten_khach: e.target.value }))}
                className="input-field w-full disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
                placeholder="Nguyễn Văn A"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">
                Số điện thoại *
              </label>
              <input
                required
                type="tel"
                value={form.so_dien_thoai}
                onChange={e => setForm(p => ({ ...p, so_dien_thoai: e.target.value }))}
                className="input-field w-full"
                placeholder="0901234567"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">
                CCCD / Passport *
              </label>
              <input
                required
                value={form.cccd || ''}
                onChange={e => setForm(p => ({ ...p, cccd: e.target.value }))}
                className="input-field w-full"
                placeholder="012345678910"
              />
            </div>
          </div>
        </div>

        <hr className="border-slate-200" />

        {/* THÔNG TIN LƯU TRÚ */}
        <div>
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Thông tin lưu trú
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">
                Ngày đến *
              </label>
              <input
                required
                type="date"
                disabled={!isWalkIn}
                value={form.ngay_den}
                onChange={e => setForm(p => ({ ...p, ngay_den: e.target.value }))}
                className="input-field w-full disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">
                Ngày đi *
              </label>
              <input
                required
                type="date"
                disabled={!isWalkIn}
                value={form.ngay_di}
                onChange={e => setForm(p => ({ ...p, ngay_di: e.target.value }))}
                className="input-field w-full disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
              />
            </div>

            {/* SMART ROOM SELECT */}
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">
                Số phòng *
              </label>
              {hasPreAssignedRoom ? (
                // Pre-booked & already has room → locked
                <input
                  disabled
                  value={form.so_phong}
                  className="input-field w-full bg-slate-50 text-slate-500 font-bold cursor-not-allowed"
                />
              ) : isFetchingRooms ? (
                <select disabled className="input-field w-full bg-slate-50 text-slate-400 animate-pulse cursor-not-allowed">
                  <option>Đang tìm phòng trống...</option>
                </select>
              ) : (
                <select
                  required
                  value={form.so_phong}
                  onChange={e => {
                    const room = filteredRooms.find(r => r.so_phong === e.target.value);
                    setForm(p => ({ ...p, so_phong: e.target.value, ma_loai_phong: room?.ma_loai_phong || p.ma_loai_phong }));
                  }}
                  className="input-field w-full font-semibold text-[#4EB5C3]"
                >
                  <option value="">-- Chọn phòng --</option>
                  {filteredRooms.map(r => (
                    <option key={r.so_phong} value={r.so_phong}>
                      Phòng {r.so_phong} — {r.ma_loai_phong}
                    </option>
                  ))}
                  {filteredRooms.length === 0 && (
                    <option value="" disabled>Không có phòng trống phù hợp</option>
                  )}
                </select>
              )}
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">
                Tiền cọc / Trả trước (VNĐ) *
              </label>
              <input
                required
                type="number"
                min="0"
                value={form.tien_coc || ''}
                onChange={e => setForm(p => ({ ...p, tien_coc: e.target.value }))}
                className="input-field w-full font-bold text-emerald-600"
                placeholder="500000"
              />
              <p className="text-xs text-slate-400 mt-1 italic">Lưu dạng String để xử lý Decimal.</p>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors"
          >
            Đóng
          </button>
          <button
            type="submit"
            disabled={submitting || (!hasPreAssignedRoom && filteredRooms.length === 0 && !form.so_phong)}
            className="px-6 py-2 bg-[#4EB5C3] text-white rounded-xl text-sm font-bold hover:bg-[#3da4b2] transition-all shadow-lg shadow-cyan-500/20 disabled:opacity-60"
          >
            {submitting ? 'Đang xử lý...' : 'Xác nhận Nhận phòng'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

// ─────────────────────────────────────────────
// Main Page Component: Reception
// ─────────────────────────────────────────────
const emptyForm = (): Reservation => ({
  ho_ten_khach: '',
  so_dien_thoai: '',
  cccd: '',
  ngay_den: new Date().toISOString().split('T')[0],
  ngay_di: new Date(Date.now() + 86400000).toISOString().split('T')[0],
  ma_loai_phong: 'STD',
  so_phong: '',
  tong_tien: '0',
  tien_coc: '0',
});

export const Reception: React.FC = () => {
  const todayString = new Date().toISOString().split('T')[0];

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [allRooms, setAllRooms] = useState<Room[]>([]);
  const [availableRooms, setAvailableRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFetchingRooms, setIsFetchingRooms] = useState(false);

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isWalkIn, setIsWalkIn] = useState(true);
  const [form, setForm] = useState<Reservation>(emptyForm());
  const [toast, setToast] = useState<ToastState | null>(null);
  const [cleanRoom, setCleanRoom] = useState<(Room & { id?: string }) | null>(null);

  // Persist view mode
  useEffect(() => {
    const saved = localStorage.getItem('receptionViewMode');
    if (saved === 'grid' || saved === 'list') setViewMode(saved);
  }, []);

  const handleToggleView = (mode: 'list' | 'grid') => {
    setViewMode(mode);
    localStorage.setItem('receptionViewMode', mode);
  };

  // Real-time reservations
  useEffect(() => {
    const q = query(
      collection(db, 'reservations'),
      where('trang_thai_booking', 'in', ['Đã xác nhận', 'Checked-in', 'Pending']),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(q, snap => {
      setReservations(snap.docs.map(d => ({ id: d.id, ...d.data() })) as Reservation[]);
      setLoading(false);
    }, err => {
      console.error('Firestore error (cần Composite Index):', err);
      setLoading(false);
    });
    return unsub;
  }, []);

  // Real-time rooms
  useEffect(() => {
    const q = query(collection(db, 'rooms'));
    const unsub = onSnapshot(q, snap => {
      const rooms = snap.docs.map(d => ({ id: d.id, ...d.data() } as Room & {id: string}));
      setAllRooms(rooms.sort((a, b) => a.so_phong.localeCompare(b.so_phong)));
    }, err => console.error('Rooms error:', err));
    return unsub;
  }, []);

  // Fetch available rooms when modal opens or dates change
  const fetchAvailable = useCallback(async (ngay_den: string, ngay_di: string) => {
    setIsFetchingRooms(true);
    try {
      const rooms = await getAvailableRooms(ngay_den, ngay_di);
      setAvailableRooms(rooms);
    } finally {
      setIsFetchingRooms(false);
    }
  }, []);

  useEffect(() => {
    if (modalOpen) {
      fetchAvailable(form.ngay_den, form.ngay_di);
    }
  }, [modalOpen, form.ngay_den, form.ngay_di, fetchAvailable]);

  // Computed: today's expected arrivals
  const expectedArrivals = reservations.filter(r =>
    r.trang_thai_booking?.toLowerCase().includes('xác nhận') &&
    r.ngay_den === todayString
  );

  const openWalkIn = () => {
    setForm(emptyForm());
    setIsWalkIn(true);
    setModalOpen(true);
  };

  const openPreBooked = (booking: Reservation) => {
    setForm({ ...booking, cccd: booking.cccd || '', tien_coc: booking.tien_coc || '0' });
    setIsWalkIn(false);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.so_dien_thoai) { setToast({ type: 'error', message: 'Vui lòng nhập Số điện thoại khách hàng' }); return; }
    if (!form.cccd) { setToast({ type: 'error', message: 'Vui lòng nhập số CCCD / Passport' }); return; }
    if (!form.so_phong) { setToast({ type: 'error', message: 'Vui lòng chọn Số phòng' }); return; }
    // FIX BUG #3: tien_coc trống → tự default '0' thay vì chặn submit
    const safeForm = { ...form, tien_coc: form.tien_coc || '0' };
    setSubmitting(true);
    try {
      await processCheckIn(safeForm, isWalkIn);
      setModalOpen(false);
      setForm(emptyForm());
      setToast({ type: 'success', message: 'Nhận phòng thành công!' });
    } catch (err: any) {
      setToast({ type: 'error', message: err.message || 'Không thể nhận phòng. Vui lòng thử lại!' });
    } finally {
      setSubmitting(false);
    }
  };

  const COLUMNS = [
    { key: 'ma_booking', label: 'Mã Booking', render: (v: string) => <span className="font-bold text-[#4EB5C3] font-mono">{v}</span> },
    { key: 'ho_ten_khach', label: 'Tên khách' },
    { key: 'so_phong', label: 'Phòng' },
    { key: 'ngay_den', label: 'Ngày đến' },
    { key: 'ngay_di', label: 'Ngày đi' },
    { key: 'trang_thai_booking', label: 'Trạng thái', render: (v: string) => <Badge label={v} /> },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">Lễ tân (Nhận/Trả phòng)</h1>
          <p className="text-slate-500 text-sm mt-1">Unified Model (Reservations) • writeBatch Atomic</p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
          {/* Arrivals Bell */}
          <button
            onClick={() => setDrawerOpen(true)}
            className="relative flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl text-sm font-bold hover:bg-amber-100 transition-all"
          >
            <BellRing className="w-4 h-4" />
            Khách đến hôm nay
            {expectedArrivals.length > 0 && (
              <span className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center">
                {expectedArrivals.length}
              </span>
            )}
          </button>

          {/* View Toggle */}
          <div className="flex bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => handleToggleView('list')}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold transition-all ${viewMode === 'list' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <List className="w-4 h-4" /> Danh sách
            </button>
            <button
              onClick={() => handleToggleView('grid')}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold transition-all ${viewMode === 'grid' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <Grid className="w-4 h-4" /> Sơ đồ phòng
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {viewMode === 'list' ? (
        <DataTable
          title="Khách dự kiến đến & Đang lưu trú"
          columns={COLUMNS}
          data={reservations}
          loading={loading}
          searchKeys={['ma_booking', 'ho_ten_khach', 'so_phong']}
          onAdd={openWalkIn}
          addLabel="Khách Walk-in Nhận phòng"
          actions={(row) => (
            <div className="flex items-center gap-1">
              {row.trang_thai_booking === 'Đã xác nhận' && (
                <button
                  onClick={() => openPreBooked(row)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-lg transition-colors text-xs font-bold"
                >
                  <CheckCircle className="w-4 h-4" /> Nhận phòng
                </button>
              )}
              {row.trang_thai_booking === 'Checked-in' && (
                <span className="flex items-center gap-1 px-3 py-1.5 text-slate-400 text-xs font-bold">
                  <Clock className="w-4 h-4" /> Đang ở
                </span>
              )}
            </div>
          )}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <h2 className="text-base md:text-lg font-bold text-slate-800">Sơ đồ phòng (Room Map)</h2>
            <div className="flex flex-wrap gap-4 text-xs md:text-sm font-medium">
              <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-emerald-100 border border-emerald-300" /> Trống</div>
              <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-rose-100 border border-rose-300" /> Đang ở</div>
              <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-amber-100 border border-amber-300" /> Đang dọn</div>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-3 md:gap-4">
            {allRooms.map(room => {
              // Tìm xem phòng này có khách đang Checked-in không
              const roomNumber = String(room.so_phong).trim();
              const activeBooking = reservations.find(r => String(r.so_phong).trim() === roomNumber && r.trang_thai_booking === 'Checked-in');
              
              // Tự động gỡ lỗi "bóng ma" (Ghost status): Nếu DB là Occupied nhưng ko có booking nào Checked-in
              let displayStatus = room.trang_thai_vat_ly;
              if (displayStatus === 'Occupied' && !activeBooking) {
                displayStatus = 'Dirty'; // Trả phòng rồi nhưng DB kẹt trạng thái -> Ép về Dirty trên UI
              } else if (activeBooking && displayStatus !== 'Occupied') {
                displayStatus = 'Occupied'; // Đã nhận phòng nhưng DB kẹt -> Ép về Occupied
              }

              let cls = 'bg-slate-100 border-slate-300 text-slate-700';
              if (displayStatus === 'Available') cls = 'bg-green-100 border-green-500 text-green-800 hover:bg-green-200 cursor-pointer shadow-sm';
              else if (displayStatus === 'Occupied') cls = 'bg-red-100 border-red-500 text-red-800 shadow-sm';
              else if (['Dirty', 'Cleaning'].includes(displayStatus)) cls = 'bg-yellow-100 border-yellow-500 text-yellow-800 shadow-sm';
              
              return (
                <div
                  key={room.so_phong}
                  onClick={() => {
                    if (displayStatus === 'Available') {
                      setForm(p => ({ ...emptyForm(), so_phong: room.so_phong, ma_loai_phong: room.ma_loai_phong }));
                      setIsWalkIn(true);
                      setModalOpen(true);
                    } else if (['Dirty', 'Cleaning'].includes(displayStatus)) {
                      setCleanRoom(room);
                    }
                  }}
                  className={`border rounded-xl p-4 flex flex-col items-center justify-center transition-all aspect-square hover:scale-105 active:scale-95 ${cls} ${displayStatus !== 'Available' ? 'cursor-default opacity-90' : ''}`}
                >
                  <span className="text-2xl font-black mb-1">{room.so_phong}</span>
                  {activeBooking ? (
                    <span className="text-[11px] font-bold opacity-90 text-center truncate w-full px-1">
                      {activeBooking.ho_ten_khach.split(' ').slice(-2).join(' ')}
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold opacity-80 uppercase tracking-widest">{room.ma_loai_phong}</span>
                  )}
                  <span className="text-[10px] mt-2 font-semibold bg-white/60 px-2.5 py-0.5 rounded-full">{displayStatus}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Arrivals Drawer */}
      <ArrivalsDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        arrivals={expectedArrivals}
        onCheckIn={openPreBooked}
      />

      {/* Check-in Modal */}
      <CheckInModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        isWalkIn={isWalkIn}
        form={form}
        setForm={setForm}
        availableRooms={availableRooms}
        isFetchingRooms={isFetchingRooms}
        submitting={submitting}
        onSubmit={handleSubmit}
      />

      <ConfirmModal
        isOpen={!!cleanRoom}
        title="Xác nhận phòng sạch"
        message={`Xác nhận phòng ${cleanRoom?.so_phong ?? ''} đã dọn xong và sẵn sàng đón khách?`}
        confirmLabel="Xác nhận"
        onConfirm={async () => {
          const room = cleanRoom;
          setCleanRoom(null);
          if (!room?.id) return;
          try {
            const { doc, updateDoc } = await import('firebase/firestore');
            await updateDoc(doc(db, 'rooms', room.id), { trang_thai_vat_ly: 'Available' });
            setToast({ type: 'success', message: `Phòng ${room.so_phong} đã sẵn sàng đón khách.` });
          } catch (err) {
            console.error('Lỗi cập nhật trạng thái phòng:', err);
            setToast({ type: 'error', message: 'Không thể cập nhật trạng thái phòng.' });
          }
        }}
        onClose={() => setCleanRoom(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
};
