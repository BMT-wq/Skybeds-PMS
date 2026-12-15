'use client';
// src/page-components/GuestBookingForm.tsx – Đặt phòng không cần đăng nhập

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { addDoc, collection, onSnapshot, Timestamp } from 'firebase/firestore';
import Decimal from 'decimal.js';
import { db } from '@/lib/firebase';
import { RoomCategory } from '@/types';
import { applyMemberDiscount, calculateStayTotal } from '@/services/pricingService';
import { useAuth } from '@/context/AuthContext';

const fmt = (n: number) => n.toLocaleString('vi-VN');
const iso = (d: Date) => d.toISOString().slice(0, 10);

const SERVICES = [
  { id: 'airport', label: 'Đưa đón sân bay', price: 300000 },
  { id: 'breakfast', label: 'Ăn sáng tại phòng', price: 150000 },
  { id: 'laundry', label: 'Giặt ủi', price: 100000 },
];

const PAYMENTS = [
  { id: 'vietqr', label: 'Chuyển khoản VietQR' },
  { id: 'momo', label: 'Ví MoMo' },
  { id: 'counter', label: 'Thanh toán tại quầy' },
] as const;

type PaymentId = typeof PAYMENTS[number]['id'];

export const GuestBookingForm: React.FC = () => {
  const sp = useSearchParams();
  const { user } = useAuth();
  const [categories, setCategories] = useState<RoomCategory[]>([]);
  const [categoryCode, setCategoryCode] = useState(sp.get('category') || '');
  const [form, setForm] = useState({
    checkin: sp.get('checkin') || iso(new Date()),
    checkout: sp.get('checkout') || iso(new Date(Date.now() + 86_400_000)),
    guests: Number(sp.get('guests') || 2),
    name: '',
    phone: '',
    email: '',
    arrival: '14:00',
    notes: '',
  });
  const [services, setServices] = useState<string[]>([]);
  const [payment, setPayment] = useState<PaymentId>('vietqr');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<{ code: string; total: number; deposit: number } | null>(null);

  // Ngày mặc định chỉ đặt ở client để tránh lệch giờ server
  useEffect(() => {
    setForm(f => ({
      ...f,
      checkin: f.checkin || iso(new Date()),
      checkout: f.checkout || iso(new Date(Date.now() + 86_400_000)),
    }));
  }, []);

  // Tự điền thông tin thành viên đã đăng nhập
  useEffect(() => {
    if (!user) return;
    setForm(f => ({
      ...f,
      name: f.name || user.fullName,
      email: f.email || user.email,
      phone: f.phone || user.phone || '',
    }));
  }, [user]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'room_categories'), snap => {
      const list = snap.docs.map(d => ({ ...d.data(), ma_loai_phong: d.data().ma_loai_phong || d.id })) as RoomCategory[];
      setCategories(list);
      setCategoryCode(prev => prev || list.find(c => (c.status ?? 'Hoạt động') !== 'Tạm ngưng')?.ma_loai_phong || '');
    });
    return unsub;
  }, []);

  const category = categories.find(c => c.ma_loai_phong === categoryCode);
  const nightDiff = new Date(form.checkout).getTime() - new Date(form.checkin).getTime();
  const nights = Number.isFinite(nightDiff) ? Math.max(0, Math.round(nightDiff / 86_400_000)) : 0;

  const serviceTotal = SERVICES.filter(s => services.includes(s.id)).reduce((sum, s) => sum + s.price, 0);
  const roomBase = useMemo(
    () => (category && nights > 0 ? calculateStayTotal(category, form.checkin, form.checkout).toNumber() : 0),
    [category, form.checkin, form.checkout, nights]
  );
  const roomTotal = useMemo(
    () => applyMemberDiscount(new Decimal(roomBase), !!user).toNumber(),
    [roomBase, user]
  );
  const discount = roomBase - roomTotal;
  const total = roomTotal + serviceTotal;
  const deposit = Math.round(total * 0.3);

  const toggleService = (id: string) =>
    setServices(prev => (prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!category) return setError('Vui lòng chọn hạng phòng.');
    if (!form.name.trim() || !form.phone.trim()) return setError('Vui lòng nhập họ tên và số điện thoại.');
    if (nights <= 0) return setError('Ngày trả phòng phải sau ngày nhận phòng.');

    setSubmitting(true);
    // shortcut: mã 4 số có thể trùng khi lượng đặt rất lớn; nâng cấp sang mã có timestamp nếu cần
    const ma_booking = `BK-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      await addDoc(collection(db, 'reservations'), {
        ma_booking,
        ho_ten_khach: form.name.trim(),
        so_dien_thoai: form.phone.trim(),
        email: form.email.trim(),
        cccd: '',
        so_phong: '',
        ma_loai_phong: category.ma_loai_phong,
        ngay_den: form.checkin,
        ngay_di: form.checkout,
        tong_tien: String(total),
        tien_coc: String(deposit),
        trang_thai_booking: 'Pending',
        createdAt: Timestamp.now(),
        gio_den_du_kien: form.arrival,
        ghi_chu: form.notes.trim(),
        dich_vu: SERVICES.filter(s => services.includes(s.id)).map(s => s.label),
        hinh_thuc_tt: PAYMENTS.find(p => p.id === payment)?.label,
      });
      setSuccess({ code: ma_booking, total, deposit });
    } catch (err) {
      console.error('Lỗi đặt phòng:', err);
      setError('Không thể gửi đặt phòng. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="max-w-2xl mx-auto px-5 py-16">
        <div className="bg-white border border-stone-200 rounded-lg p-8">
          <p className="text-xs uppercase tracking-[0.2em] text-[#1B6B78] font-semibold">Đặt phòng thành công</p>
          <h1 className="font-display text-3xl mt-3">Cảm ơn bạn, {form.name.trim()}.</h1>
          <p className="text-[#57534E] mt-3 text-sm leading-relaxed">
            Yêu cầu đặt phòng đã được gửi tới lễ tân. Vui lòng lưu mã đặt phòng để tra cứu.
          </p>
          <dl className="mt-6 border-t border-stone-200 pt-5 space-y-3 text-sm tabular-nums">
            <div className="flex justify-between"><dt className="text-[#57534E]">Mã đặt phòng</dt><dd className="font-semibold">{success.code}</dd></div>
            <div className="flex justify-between"><dt className="text-[#57534E]">Tổng tiền</dt><dd>{fmt(success.total)} ₫</dd></div>
            <div className="flex justify-between"><dt className="text-[#57534E]">Cọc 30%</dt><dd>{fmt(success.deposit)} ₫</dd></div>
          </dl>
          <div className="mt-7 flex gap-3">
            <Link href="/my-booking" className="h-10 px-5 inline-flex items-center rounded-md bg-[#1B6B78] text-white text-sm font-semibold hover:bg-[#134E58]">Tra cứu đặt phòng</Link>
            <Link href="/" className="h-10 px-5 inline-flex items-center rounded-md border border-stone-200 text-sm text-[#57534E] hover:border-[#1B6B78]">Về trang chủ</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-5 py-10">
      <h1 className="font-display text-3xl">Đặt phòng</h1>
      <p className="text-sm text-[#57534E] mt-2">Điền thông tin liên hệ, chọn dịch vụ và xác nhận. Không cần đăng nhập.</p>
      <p className="text-xs text-[#57534E] mt-1">
        {user ? `Thành viên ${user.fullName}: tự động giảm 5% tiền phòng.` : 'Thành viên đăng nhập được giảm 5% tiền phòng.'}
      </p>

      <form onSubmit={handleSubmit} className="mt-8 grid lg:grid-cols-[1.2fr_0.8fr] gap-10 items-start">
        <div className="space-y-6">
          <section className="bg-white border border-stone-200 rounded-lg p-6">
            <h2 className="font-display text-xl mb-4">Thông tin khách</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="text-xs font-semibold text-[#57534E]">Họ tên *
                <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="mt-1.5 w-full h-10 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm text-[#18181B]" />
              </label>
              <label className="text-xs font-semibold text-[#57534E]">Số điện thoại *
                <input type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="mt-1.5 w-full h-10 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm text-[#18181B] tabular-nums" />
              </label>
              <label className="text-xs font-semibold text-[#57534E]">Email
                <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="mt-1.5 w-full h-10 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm text-[#18181B]" />
              </label>
              <label className="text-xs font-semibold text-[#57534E]">Giờ đến dự kiến
                <input type="time" value={form.arrival} onChange={e => setForm({ ...form, arrival: e.target.value })} className="mt-1.5 w-full h-10 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm text-[#18181B] tabular-nums" />
              </label>
              <label className="sm:col-span-2 text-xs font-semibold text-[#57534E]">Ghi chú
                <textarea rows={3} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} className="mt-1.5 w-full px-3 py-2 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm text-[#18181B] resize-none" />
              </label>
            </div>
          </section>

          <section className="bg-white border border-stone-200 rounded-lg p-6">
            <h2 className="font-display text-xl mb-4">Lưu trú</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="sm:col-span-2 text-xs font-semibold text-[#57534E]">Hạng phòng
                <select value={categoryCode} onChange={e => setCategoryCode(e.target.value)} className="mt-1.5 w-full h-10 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm text-[#18181B]">
                  {categories.filter(c => (c.status ?? 'Hoạt động') !== 'Tạm ngưng').map(c => (
                    <option key={c.ma_loai_phong} value={c.ma_loai_phong}>{c.ten_loai_phong}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-[#57534E]">Nhận phòng
                <input type="date" value={form.checkin} onChange={e => setForm({ ...form, checkin: e.target.value })} className="mt-1.5 w-full h-10 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm text-[#18181B] tabular-nums" />
              </label>
              <label className="text-xs font-semibold text-[#57534E]">Trả phòng
                <input type="date" min={form.checkin} value={form.checkout} onChange={e => setForm({ ...form, checkout: e.target.value })} className="mt-1.5 w-full h-10 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm text-[#18181B] tabular-nums" />
              </label>
              <label className="text-xs font-semibold text-[#57534E]">Số khách
                <input type="number" min={1} max={8} value={form.guests} onChange={e => setForm({ ...form, guests: Number(e.target.value) })} className="mt-1.5 w-full h-10 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm text-[#18181B] tabular-nums" />
              </label>
            </div>
          </section>

          <section className="bg-white border border-stone-200 rounded-lg p-6">
            <h2 className="font-display text-xl mb-4">Dịch vụ thêm</h2>
            <div className="space-y-3">
              {SERVICES.map(s => (
                <label key={s.id} className="flex items-center justify-between gap-4 text-sm cursor-pointer">
                  <span className="flex items-center gap-3">
                    <input type="checkbox" checked={services.includes(s.id)} onChange={() => toggleService(s.id)} className="w-4 h-4 accent-[#1B6B78]" />
                    {s.label}
                  </span>
                  <span className="text-[#57534E] tabular-nums">+{fmt(s.price)} ₫</span>
                </label>
              ))}
            </div>
          </section>

          <section className="bg-white border border-stone-200 rounded-lg p-6">
            <h2 className="font-display text-xl mb-4">Thanh toán cọc 30%</h2>
            <div className="space-y-3">
              {PAYMENTS.map(p => (
                <label key={p.id} className="flex items-center gap-3 text-sm cursor-pointer">
                  <input type="radio" name="payment" checked={payment === p.id} onChange={() => setPayment(p.id)} className="w-4 h-4 accent-[#1B6B78]" />
                  {p.label}
                </label>
              ))}
            </div>
            {payment !== 'counter' && (
              <div className="mt-5 flex items-start gap-4 border-t border-stone-200 pt-5">
                <img src={payment === 'vietqr' ? '/images/qr-bank.jpg' : '/images/qr-momo.jpg'} alt="Mã QR thanh toán" className="w-32 h-32 object-contain border border-stone-200 rounded" />
                <p className="text-xs text-[#57534E] leading-relaxed">
                  Quét mã để chuyển khoản tiền cọc <span className="font-semibold text-[#18181B] tabular-nums">{fmt(deposit)} ₫</span>.
                  Nội dung: mã đặt phòng + số điện thoại. Lễ tân xác nhận sau khi nhận được cọc.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Sticky summary */}
        <aside className="lg:sticky lg:top-24 bg-white border border-stone-200 rounded-lg p-6">
          <h2 className="font-display text-xl mb-4">Tóm tắt</h2>
          <p className="text-sm font-medium">{category?.ten_loai_phong || '—'}</p>
          <p className="text-sm text-[#57534E] mt-1 tabular-nums">
            {form.checkin ? new Date(form.checkin).toLocaleDateString('vi-VN') : '—'} → {form.checkout ? new Date(form.checkout).toLocaleDateString('vi-VN') : '—'}
          </p>
          <p className="text-xs text-[#57534E] tabular-nums mt-1">{nights} đêm · {form.guests} khách</p>

          <div className="mt-5 pt-5 border-t border-stone-200 space-y-2 text-sm tabular-nums">
            <div className="flex justify-between"><span className="text-[#57534E]">Tiền phòng</span><span>{fmt(roomBase)} ₫</span></div>
            {discount > 0 && (
              <div className="flex justify-between text-[#1B6B78]"><span>Ưu đãi thành viên -5%</span><span>-{fmt(discount)} ₫</span></div>
            )}
            {serviceTotal > 0 && <div className="flex justify-between"><span className="text-[#57534E]">Dịch vụ</span><span>{fmt(serviceTotal)} ₫</span></div>}
            <div className="flex justify-between font-semibold pt-2 border-t border-stone-100"><span>Tổng</span><span>{fmt(total)} ₫</span></div>
            <div className="flex justify-between text-[#1B6B78] font-semibold"><span>Cọc 30%</span><span>{fmt(deposit)} ₫</span></div>
          </div>

          {error && <p className="mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</p>}

          <button
            type="submit"
            disabled={submitting || nights <= 0}
            className="mt-5 h-11 w-full rounded-md bg-[#1B6B78] text-white text-sm font-semibold hover:bg-[#134E58] transition-colors disabled:opacity-50"
          >
            {submitting ? 'Đang gửi...' : 'Xác nhận đặt phòng'}
          </button>
          <p className="text-xs text-[#57534E] mt-3">Bằng việc xác nhận, bạn đồng ý chính sách hủy phòng của khách sạn.</p>
        </aside>
      </form>
    </div>
  );
};
