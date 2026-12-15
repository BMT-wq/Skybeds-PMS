'use client';
// src/app/(guest)/my-booking/page.tsx – Tra cứu & hủy đặt phòng

import React, { useEffect, useState } from 'react';
import { collection, doc, getDocs, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Reservation, RoomCategory } from '@/types';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { useAuth } from '@/context/AuthContext';

const fmt = (n: number) => n.toLocaleString('vi-VN');

const STATUS_LABEL: Record<string, string> = {
  Pending: 'Chờ xác nhận cọc',
  'Đã xác nhận': 'Đã xác nhận',
  'Checked-in': 'Đang lưu trú',
  'Checked-out': 'Đã trả phòng',
  Canceled: 'Đã hủy',
};

export default function MyBookingPage() {
  const { user } = useAuth();
  const [form, setForm] = useState({ code: '', phone: '' });
  const [booking, setBooking] = useState<Reservation | null>(null);
  const [myBookings, setMyBookings] = useState<Reservation[]>([]);
  const [categories, setCategories] = useState<RoomCategory[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [searching, setSearching] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'room_categories'), snap => {
      setCategories(snap.docs.map(d => ({ ...d.data(), ma_loai_phong: d.data().ma_loai_phong || d.id })) as RoomCategory[]);
    });
    return unsub;
  }, []);

  // Thành viên đã đăng nhập: tải nhanh các đơn khớp email tài khoản.
  // shortcut: chỉ khớp email, khách đặt bằng SĐT khác email sẽ không hiện trong danh sách nhanh
  useEffect(() => {
    if (!user?.email) {
      setMyBookings([]);
      return;
    }
    let active = true;
    getDocs(query(collection(db, 'reservations'), where('email', '==', user.email.toLowerCase())))
      .then(snap => {
        if (!active) return;
        setMyBookings(snap.docs.map(d => ({ id: d.id, ...d.data() } as Reservation)));
      })
      .catch(() => { if (active) setMyBookings([]); });
    return () => { active = false; };
  }, [user]);

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBooking(null);
    if (!form.code.trim() || !form.phone.trim()) return setError('Vui lòng nhập mã đặt phòng và số điện thoại.');

    setSearching(true);
    try {
      const snap = await getDocs(query(collection(db, 'reservations'), where('ma_booking', '==', form.code.trim().toUpperCase())));
      const found = snap.docs
        .map(d => ({ id: d.id, ...d.data() } as Reservation))
        .find(r => (r.so_dien_thoai || '').replace(/\s/g, '') === form.phone.trim().replace(/\s/g, ''));
      if (!found) setError('Không tìm thấy đặt phòng phù hợp với mã và số điện thoại này.');
      else setBooking(found);
    } catch (err) {
      console.error('Lỗi tra cứu:', err);
      setError('Không thể tra cứu lúc này. Vui lòng thử lại.');
    } finally {
      setSearching(false);
    }
  };

  const cancelBooking = async () => {
    if (!booking?.id) return;
    try {
      await updateDoc(doc(db, 'reservations', booking.id), { trang_thai_booking: 'Canceled' });
      setBooking({ ...booking, trang_thai_booking: 'Canceled' });
      setMyBookings(list => list.map(b => (b.id === booking.id ? { ...b, trang_thai_booking: 'Canceled' } : b)));
      setMessage('Đã gửi yêu cầu hủy. Lễ tân sẽ liên hệ nếu cần thêm thông tin.');
    } catch (err) {
      console.error('Lỗi hủy đặt phòng:', err);
      setError('Không thể hủy đặt phòng. Vui lòng liên hệ lễ tân.');
    } finally {
      setConfirmOpen(false);
    }
  };

  const catName = (code?: string) =>
    categories.find(c => c.ma_loai_phong === code)?.ten_loai_phong || code || '—';

  const total = Number(booking?.tong_tien || 0);
  const deposit = Number(booking?.tien_coc || 0);
  const canCancel = booking && !['Canceled', 'Checked-out', 'Checked-in'].includes(booking.trang_thai_booking || '');
  const categoryName = catName(booking?.ma_loai_phong);

  return (
    <div className="max-w-3xl mx-auto px-5 py-14">
      <h1 className="font-display text-3xl">Tra cứu đặt phòng</h1>
      <p className="text-sm text-[#57534E] mt-2">Nhập mã đặt phòng và số điện thoại đã dùng khi đặt.</p>

      <form onSubmit={lookup} className="mt-6 bg-white border border-stone-200 rounded-lg p-6 grid sm:grid-cols-[1fr_1fr_auto] gap-4 items-end">
        <label className="text-xs font-semibold text-[#57534E]">Mã đặt phòng
          <input value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} placeholder="BK-1234" className="mt-1.5 w-full h-10 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm uppercase tabular-nums" />
        </label>
        <label className="text-xs font-semibold text-[#57534E]">Số điện thoại
          <input type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="0901234567" className="mt-1.5 w-full h-10 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm tabular-nums" />
        </label>
        <button type="submit" disabled={searching} className="h-10 px-5 rounded-md bg-[#1B6B78] text-white text-sm font-semibold hover:bg-[#134E58] disabled:opacity-50">
          {searching ? 'Đang tìm...' : 'Tra cứu'}
        </button>
      </form>

      {myBookings.length > 0 && (
        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-2">Đơn của bạn</p>
          <div className="bg-white border border-stone-200 rounded-lg divide-y divide-stone-100">
            {myBookings.map(b => (
              <button
                key={b.id}
                onClick={() => { setBooking(b); setForm({ code: b.ma_booking || '', phone: b.so_dien_thoai || '' }); setError(''); setMessage(''); }}
                className="w-full px-5 py-3 flex items-center justify-between gap-4 text-left text-sm hover:bg-[#FAF9F6] transition-colors"
              >
                <span>
                  <span className="font-semibold tabular-nums">{b.ma_booking}</span>
                  <span className="text-[#57534E] ml-3 tabular-nums">{b.ngay_den} → {b.ngay_di}</span>
                </span>
                <span className="text-xs text-[#1B6B78]">{STATUS_LABEL[b.trang_thai_booking || ''] || b.trang_thai_booking}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {error && <p className="mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded px-4 py-3">{error}</p>}
      {message && <p className="mt-4 text-sm text-[#1B6B78] bg-[#1B6B78]/5 border border-[#1B6B78]/20 rounded px-4 py-3">{message}</p>}

      {booking && (
        <div className="mt-6 bg-white border border-stone-200 rounded-lg p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#57534E]">Mã đặt phòng</p>
              <p className="font-display text-2xl mt-1 tabular-nums">{booking.ma_booking}</p>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full border border-[#1B6B78]/30 text-[#1B6B78] bg-[#1B6B78]/5">
              {STATUS_LABEL[booking.trang_thai_booking || ''] || booking.trang_thai_booking}
            </span>
          </div>

          <dl className="mt-6 grid sm:grid-cols-2 gap-x-8 gap-y-4 text-sm border-t border-stone-200 pt-5 tabular-nums">
            <div><dt className="text-[#57534E]">Khách</dt><dd className="mt-1 font-medium">{booking.ho_ten_khach}</dd></div>
            <div><dt className="text-[#57534E]">Hạng phòng</dt><dd className="mt-1 font-medium">{categoryName}</dd></div>
            <div><dt className="text-[#57534E]">Nhận phòng</dt><dd className="mt-1 font-medium">{booking.ngay_den}</dd></div>
            <div><dt className="text-[#57534E]">Trả phòng</dt><dd className="mt-1 font-medium">{booking.ngay_di}</dd></div>
            <div><dt className="text-[#57534E]">Tổng tiền</dt><dd className="mt-1 font-medium">{fmt(total)} ₫</dd></div>
            <div><dt className="text-[#57534E]">Đã cọc</dt><dd className="mt-1 font-medium">{fmt(deposit)} ₫</dd></div>
            <div><dt className="text-[#57534E]">Còn lại</dt><dd className="mt-1 font-semibold text-[#1B6B78]">{fmt(Math.max(0, total - deposit))} ₫</dd></div>
            <div><dt className="text-[#57534E]">Hình thức</dt><dd className="mt-1 font-medium">{booking.hinh_thuc_tt || 'Tại quầy'}</dd></div>
          </dl>

          {booking.ghi_chu && <p className="mt-4 text-sm text-[#57534E]">Ghi chú: {booking.ghi_chu}</p>}

          {canCancel && (
            <div className="mt-6 pt-5 border-t border-stone-200">
              <button onClick={() => setConfirmOpen(true)} className="h-10 px-5 rounded-md border border-red-200 text-red-700 text-sm font-semibold hover:bg-red-50 transition-colors">
                Yêu cầu hủy đặt phòng
              </button>
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        isOpen={confirmOpen}
        title="Hủy đặt phòng"
        message={`Bạn chắc chắn muốn hủy đặt phòng ${booking?.ma_booking || ''}? Thao tác này không thể hoàn tác.`}
        confirmLabel="Hủy đặt phòng"
        cancelLabel="Giữ lại"
        danger
        onConfirm={cancelBooking}
        onClose={() => setConfirmOpen(false)}
      />
    </div>
  );
}
