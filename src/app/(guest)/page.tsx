'use client';
// src/app/(guest)/page.tsx – Trang chủ khách: hero + tìm phòng + hạng phòng

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BedDouble, Coffee, ParkingCircle, ShieldCheck, Wifi } from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Room, RoomCategory } from '@/types';
import { calculateStayTotal, getNightlyRate, isHoliday, isWeekendNight } from '@/services/pricingService';
import { handleImageError, roomImage } from '@/lib/guestImages';

const fmt = (n: number) => n.toLocaleString('vi-VN');
const iso = (d: Date) => d.toISOString().slice(0, 10);

const FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'couple', label: '2 khách' },
  { id: 'family', label: 'Gia đình' },
  { id: 'balcony', label: 'Ban công' },
] as const;

type FilterId = typeof FILTERS[number]['id'];

const AMENITIES = [
  { icon: Wifi, title: 'Wi-Fi miễn phí', desc: 'Kết nối ổn định trong toàn bộ khách sạn.' },
  { icon: Coffee, title: 'Bữa sáng tại phòng', desc: 'Phục vụ từ 6:30, gọi trước 30 phút.' },
  { icon: ParkingCircle, title: 'Bãi đỗ xe', desc: 'Chỗ đỗ miễn phí cho khách lưu trú.' },
  { icon: ShieldCheck, title: 'Lễ tân 24/7', desc: 'Hỗ trợ nhận phòng muộn và giữ hành lý.' },
];

export default function GuestHomePage() {
  const [categories, setCategories] = useState<RoomCategory[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<FilterId>('all');
  const [search, setSearch] = useState({ checkin: '', checkout: '', guests: 2 });

  // Ngày mặc định chỉ đặt ở client để không bị lệch giờ server / dữ liệu build tĩnh
  useEffect(() => {
    setSearch(s => ({
      ...s,
      checkin: s.checkin || iso(new Date()),
      checkout: s.checkout || iso(new Date(Date.now() + 86_400_000)),
    }));
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'room_categories'), snap => {
      setCategories(snap.docs.map(d => ({ ...d.data(), ma_loai_phong: d.data().ma_loai_phong || d.id })) as RoomCategory[]);
      setLoaded(true);
    });
    const unsubRooms = onSnapshot(collection(db, 'rooms'), snap => {
      setRooms(snap.docs.map(d => d.data() as Room));
    });
    return () => { unsub(); unsubRooms(); };
  }, []);

  const nights = useMemo(() => {
    const diff = new Date(search.checkout).getTime() - new Date(search.checkin).getTime();
    return Number.isFinite(diff) ? Math.max(0, Math.round(diff / 86_400_000)) : 0;
  }, [search.checkin, search.checkout]);

  // Cơ cấu giá của khoảng ngày đang chọn
  const nightTypes = useMemo(() => {
    let weekday = 0, weekend = 0, holiday = 0;
    const current = new Date(search.checkin);
    const end = new Date(search.checkout);
    while (current < end) {
      if (isHoliday(current)) holiday += 1;
      else if (isWeekendNight(current)) weekend += 1;
      else weekday += 1;
      current.setDate(current.getDate() + 1);
    }
    return { weekday, weekend, holiday };
  }, [search.checkin, search.checkout]);

  const availableCount = (code: string) =>
    rooms.filter(r => r.ma_loai_phong === code && r.trang_thai_vat_ly === 'Available').length;

  const matchesFilter = (c: RoomCategory) => {
    if (filter === 'couple') return (c.maxOccupancy ?? 2) >= 2;
    if (filter === 'family') return (c.maxOccupancy ?? 2) >= 4;
    if (filter === 'balcony') return `${c.view || ''} ${(c.amenities || []).join(' ')}`.toLowerCase().includes('ban công');
    return true;
  };

  const activeCategories = categories.filter(c =>
    (c.status ?? 'Hoạt động') !== 'Tạm ngưng' && availableCount(c.ma_loai_phong) > 0 && matchesFilter(c)
  );

  const heroImage = categories.find(c => c.images?.length)?.images?.[0] || '/images/hero.jpg';
  const query = `checkin=${search.checkin}&checkout=${search.checkout}&guests=${search.guests}`;

  return (
    <div>
      {/* Hero + thanh tìm phòng nổi */}
      <section className="max-w-6xl mx-auto px-5 pt-6">
        <div className="relative rounded-2xl overflow-hidden aspect-[16/10] md:aspect-[21/9] bg-[#1B6B78]">
          <img
            src={heroImage}
            alt="Không gian khách sạn Skybeds"
            onError={handleImageError}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 md:p-10 text-white">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/75">Skybeds Hotel</p>
            <h1 className="font-display text-3xl md:text-5xl leading-tight mt-3 max-w-2xl">
              Một chỗ nghỉ yên tĩnh, đúng giá, đúng ý.
            </h1>
          </div>
        </div>

        {/* Search bar chồng lên mép hero */}
        <div className="relative z-10 -mt-10 md:-mt-14 mx-3 md:mx-8 bg-white border border-stone-200 rounded-xl p-4 md:p-5 shadow-sm">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="text-xs font-semibold text-[#57534E]">
              Nhận phòng
              <input
                type="date"
                value={search.checkin}
                onChange={e => setSearch(s => ({ ...s, checkin: e.target.value }))}
                className="mt-1.5 w-full h-11 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm text-[#18181B] tabular-nums"
              />
            </label>
            <label className="text-xs font-semibold text-[#57534E]">
              Trả phòng
              <input
                type="date"
                min={search.checkin}
                value={search.checkout}
                onChange={e => setSearch(s => ({ ...s, checkout: e.target.value }))}
                className="mt-1.5 w-full h-11 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm text-[#18181B] tabular-nums"
              />
            </label>
            <label className="text-xs font-semibold text-[#57534E]">
              Số khách
              <input
                type="number"
                min={1}
                max={8}
                value={search.guests}
                onChange={e => setSearch(s => ({ ...s, guests: Number(e.target.value) }))}
                className="mt-1.5 w-full h-11 px-3 rounded-md border border-stone-200 bg-[#FAF9F6] text-sm text-[#18181B] tabular-nums"
              />
            </label>
            <a
              href="#rooms"
              className="self-end h-11 inline-flex items-center justify-center rounded-md bg-[#1B6B78] text-white text-sm font-semibold hover:bg-[#134E58] transition-colors"
            >
              Kiểm tra phòng trống
            </a>
          </div>
          {nights > 0 && (
            <p className="mt-3 text-xs text-[#57534E] tabular-nums">
              {nights} đêm · {search.guests} khách
              {nightTypes.weekday > 0 && ` · ${nightTypes.weekday} ngày thường`}
              {nightTypes.weekend > 0 && ` · ${nightTypes.weekend} cuối tuần (+20%)`}
              {nightTypes.holiday > 0 && ` · ${nightTypes.holiday} ngày lễ (+50%)`}
            </p>
          )}
        </div>
      </section>

      {/* Room categories */}
      <section id="rooms" className="max-w-6xl mx-auto px-5 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-3xl text-[#18181B]">Hạng phòng</h2>
            <p className="text-sm text-[#57534E] mt-1.5">Hạng phòng đang hoạt động và còn phòng trống, cập nhật real-time.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {FILTERS.map(f => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                aria-pressed={filter === f.id}
                className={`h-10 px-4 rounded-full border text-sm transition-colors ${
                  filter === f.id
                    ? 'bg-[#1B6B78] border-[#1B6B78] text-white'
                    : 'border-stone-200 text-[#57534E] hover:border-[#1B6B78] hover:text-[#1B6B78]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {!loaded ? (
          <div className="grid md:grid-cols-2 gap-8">
            {[0, 1].map(i => (
              <div key={i} className="bg-white border border-stone-200 rounded-lg overflow-hidden animate-pulse">
                <div className="aspect-[16/9] bg-stone-100" />
                <div className="p-6 space-y-3">
                  <div className="h-6 w-2/3 bg-stone-100 rounded" />
                  <div className="h-4 w-full bg-stone-100 rounded" />
                  <div className="h-4 w-4/5 bg-stone-100 rounded" />
                  <div className="h-10 w-40 bg-stone-100 rounded mt-6" />
                </div>
              </div>
            ))}
          </div>
        ) : activeCategories.length === 0 ? (
          <div className="border border-dashed border-stone-300 bg-white rounded-lg p-10 text-center">
            <p className="font-display text-xl text-[#18181B]">Chưa có hạng phòng phù hợp</p>
            <p className="text-sm text-[#57534E] mt-2">
              Thử bộ lọc khác hoặc liên hệ lễ tân qua hotline <span className="tabular-nums">1900 0000</span>.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-8">
            {activeCategories.map(cat => {
              const image = roomImage(cat.ma_loai_phong, cat.images);
              const total = nights > 0 ? calculateStayTotal(cat, search.checkin, search.checkout) : null;
              return (
                <article key={cat.ma_loai_phong} className="group bg-white border border-stone-200 rounded-lg overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-0.5 hover:shadow-sm">
                  <div className="overflow-hidden">
                    <img
                      src={image}
                      alt={cat.ten_loai_phong}
                      onError={handleImageError}
                      className="w-full aspect-[16/9] object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="p-6 flex flex-col flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-2xl text-[#18181B]">{cat.ten_loai_phong}</h3>
                      <span className="text-xs text-[#57534E] tabular-nums">còn {availableCount(cat.ma_loai_phong)} phòng</span>
                    </div>

                    <p className="text-sm text-[#57534E] mt-2 leading-relaxed line-clamp-2">
                      {cat.mieu_ta || 'Không gian nghỉ được chăm chút mỗi ngày.'}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#57534E] tabular-nums">
                      {cat.area_sqm ? <span>{cat.area_sqm} m²</span> : null}
                      {cat.bed_type ? <span>{cat.bed_type}</span> : null}
                      {cat.view ? <span>{cat.view}</span> : null}
                      <span>Tối đa {cat.maxOccupancy ?? 2} khách</span>
                    </div>

                    {!!cat.amenities?.length && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {cat.amenities.slice(0, 4).map(a => (
                          <span key={a} className="text-[11px] px-2 py-1 rounded border border-stone-200 text-[#57534E]">{a}</span>
                        ))}
                      </div>
                    )}

                    <div className="mt-6 pt-5 border-t border-stone-200 flex items-end justify-between gap-4 mt-auto">
                      <div className="tabular-nums">
                        <p className="text-lg font-semibold text-[#18181B]">{fmt(nights > 0 ? getNightlyRate(cat, new Date(search.checkin)).toNumber() : Number(cat.gia_mac_dinh) || 0)} ₫ <span className="text-xs font-normal text-[#57534E]">/ đêm đầu</span></p>
                        {total && <p className="text-xs text-[#57534E] mt-1">Tổng {nights} đêm: {fmt(total.toNumber())} ₫</p>}
                      </div>
                      <div className="flex gap-2">
                        <Link
                          href={`/rooms/${cat.ma_loai_phong}?${query}`}
                          className="h-10 px-4 inline-flex items-center rounded-md border border-stone-200 text-sm text-[#57534E] hover:border-[#1B6B78] hover:text-[#1B6B78] transition-colors"
                        >
                          Chi tiết
                        </Link>
                        <Link
                          href={`/book?category=${cat.ma_loai_phong}&${query}`}
                          className="h-10 px-4 inline-flex items-center rounded-md bg-[#1B6B78] text-white text-sm font-semibold hover:bg-[#134E58] transition-colors"
                        >
                          Đặt phòng
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Tiện ích dạng bento */}
      <section className="max-w-6xl mx-auto px-5 pb-6">
        <div className="grid sm:grid-cols-2 gap-4">
          {AMENITIES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="bg-white border border-stone-200 rounded-lg p-5 flex items-start gap-4">
              <Icon className="w-5 h-5 text-[#1B6B78] shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden />
              <div>
                <p className="font-semibold text-[#18181B]">{title}</p>
                <p className="text-sm text-[#57534E] mt-1 leading-relaxed">{desc}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 bg-white border border-stone-200 rounded-lg p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <BedDouble className="w-5 h-5 text-[#1B6B78] mt-0.5" strokeWidth={1.5} aria-hidden />
            <div>
              <p className="font-display text-xl">Đã có mã đặt phòng?</p>
              <p className="text-sm text-[#57534E] mt-1">Tra cứu trạng thái, số tiền cọc và yêu cầu hủy.</p>
            </div>
          </div>
          <Link href="/my-booking" className="h-11 px-5 inline-flex items-center rounded-md border border-[#1B6B78] text-[#1B6B78] text-sm font-semibold hover:bg-[#1B6B78]/5 transition-colors">
            Tra cứu đặt phòng
          </Link>
        </div>
      </section>
    </div>
  );
}
