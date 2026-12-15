'use client';
// src/page-components/GuestRoomDetail.tsx – Chi tiết hạng phòng cho khách

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Room, RoomCategory } from '@/types';
import { calculateStayTotal, getNightlyRate, isHoliday, isWeekendNight } from '@/services/pricingService';
import { handleImageError, roomImage } from '@/lib/guestImages';

const fmt = (n: number) => n.toLocaleString('vi-VN');
const iso = (d: Date) => d.toISOString().slice(0, 10);

export const GuestRoomDetail: React.FC<{ id: string }> = ({ id }) => {
  const sp = useSearchParams();
  const [range, setRange] = useState({
    checkin: sp.get('checkin') || '',
    checkout: sp.get('checkout') || '',
  });
  const guests = sp.get('guests') || '2';
  const { checkin, checkout } = range;

  // Ngày mặc định chỉ đặt ở client để tránh lệch giờ server
  useEffect(() => {
    setRange(r => ({
      checkin: r.checkin || iso(new Date()),
      checkout: r.checkout || iso(new Date(Date.now() + 86_400_000)),
    }));
  }, []);

  const [category, setCategory] = useState<RoomCategory | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeImage, setActiveImage] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'room_categories'), snap => {
      const found = snap.docs
        .map(d => ({ ...d.data(), ma_loai_phong: d.data().ma_loai_phong || d.id }) as RoomCategory)
        .find(c => c.ma_loai_phong === id);
      setCategory(found ?? null);
      setLoading(false);
    });
    const unsubRooms = onSnapshot(collection(db, 'rooms'), snap => {
      setRooms(snap.docs.map(d => d.data() as Room));
    });
    return () => { unsub(); unsubRooms(); };
  }, [id]);

  const images = useMemo(
    () => (category?.images?.length ? category.images : [roomImage(id)]),
    [category, id]
  );
  const available = rooms.filter(r => r.ma_loai_phong === id && r.trang_thai_vat_ly === 'Available').length;

  const nights = useMemo(() => {
    const list: { date: Date; price: number; type: string }[] = [];
    if (!category) return list;
    const current = new Date(checkin);
    const end = new Date(checkout);
    while (current < end && list.length < 14) {
      list.push({
        date: new Date(current),
        price: getNightlyRate(category, current).toNumber(),
        type: isHoliday(current) ? 'Ngày lễ' : isWeekendNight(current) ? 'Cuối tuần' : 'Ngày thường',
      });
      current.setDate(current.getDate() + 1);
    }
    return list;
  }, [category, checkin, checkout]);

  const total = category ? calculateStayTotal(category, checkin, checkout) : null;
  const bookHref = `/book?category=${id}&checkin=${checkin}&checkout=${checkout}&guests=${guests}`;

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-5 py-10 animate-pulse">
        <div className="h-4 w-32 bg-stone-100 rounded" />
        <div className="mt-5 grid lg:grid-cols-[1.35fr_0.65fr] gap-10">
          <div>
            <div className="aspect-[16/9] rounded-lg bg-stone-100" />
            <div className="h-8 w-1/2 bg-stone-100 rounded mt-8" />
            <div className="h-4 w-full bg-stone-100 rounded mt-4" />
            <div className="h-4 w-4/5 bg-stone-100 rounded mt-2" />
          </div>
          <div className="h-56 rounded-lg bg-stone-100" />
        </div>
      </div>
    );
  }
  if (!category) {
    return (
      <div className="max-w-6xl mx-auto px-5 py-20">
        <p className="font-display text-2xl mb-2">Không tìm thấy hạng phòng</p>
        <Link href="/#rooms" className="text-sm text-[#1B6B78] hover:underline">← Về danh sách phòng</Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-5 py-10">
      <Link href="/#rooms" className="text-sm text-[#57534E] hover:text-[#1B6B78]">← Tất cả hạng phòng</Link>

      <div className="mt-5 grid lg:grid-cols-[1.35fr_0.65fr] gap-10">
        <div>
          {/* Gallery */}
          <div className="group aspect-[16/9] rounded-lg overflow-hidden bg-[#1B6B78]">
            <img
              src={images[activeImage]}
              alt={category.ten_loai_phong}
              onError={handleImageError}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {images.map((src, i) => (
                <button
                  key={src}
                  onClick={() => setActiveImage(i)}
                  className={`shrink-0 w-24 aspect-[4/3] rounded overflow-hidden border-2 ${i === activeImage ? 'border-[#1B6B78]' : 'border-transparent'}`}
                >
                  <img src={src} alt="" onError={handleImageError} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <h1 className="font-display text-3xl mt-8">{category.ten_loai_phong}</h1>
          <p className="mt-3 text-[#57534E] leading-relaxed">{category.mieu_ta || 'Không gian nghỉ được chăm chút mỗi ngày.'}</p>

          <dl className="mt-6 grid sm:grid-cols-3 gap-4 text-sm border-t border-stone-200 pt-6">
            <div><dt className="text-[#57534E]">Diện tích</dt><dd className="mt-1 font-medium tabular-nums">{category.area_sqm ? `${category.area_sqm} m²` : '—'}</dd></div>
            <div><dt className="text-[#57534E]">Giường</dt><dd className="mt-1 font-medium">{category.bed_type || '—'}</dd></div>
            <div><dt className="text-[#57534E]">Tầm nhìn</dt><dd className="mt-1 font-medium">{category.view || '—'}</dd></div>
          </dl>

          {!!category.amenities?.length && (
            <>
              <h2 className="font-display text-xl mt-8 mb-3">Tiện ích</h2>
              <ul className="grid sm:grid-cols-2 gap-2 text-sm text-[#57534E]">
                {category.amenities.map(a => <li key={a} className="border-b border-stone-200 pb-2">{a}</li>)}
              </ul>
            </>
          )}

          {/* Bảng giá theo ngày */}
          <h2 className="font-display text-xl mt-8 mb-3">Giá theo từng đêm</h2>
          <div className="border border-stone-200 rounded-lg overflow-hidden bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-[#57534E] border-b border-stone-200">
                  <th className="px-4 py-3 font-semibold">Ngày</th>
                  <th className="px-4 py-3 font-semibold">Loại</th>
                  <th className="px-4 py-3 font-semibold text-right">Giá</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {nights.map(n => (
                  <tr key={n.date.toISOString()} className="border-b border-stone-100 last:border-0">
                    <td className="px-4 py-3">{n.date.toLocaleDateString('vi-VN')}</td>
                    <td className="px-4 py-3 text-[#57534E]">{n.type}</td>
                    <td className="px-4 py-3 text-right">{fmt(n.price)} ₫</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Booking box */}
        <aside className="lg:sticky lg:top-24 self-start h-fit bg-white border border-stone-200 rounded-lg p-6">
          <p className="text-sm text-[#57534E]">Còn <span className="font-semibold text-[#18181B] tabular-nums">{available}</span> phòng trống</p>
          <p className="text-sm text-[#57534E] mt-4 tabular-nums">
            {checkin ? new Date(checkin).toLocaleDateString('vi-VN') : '—'} → {checkout ? new Date(checkout).toLocaleDateString('vi-VN') : '—'} · {guests} khách
          </p>
          <div className="mt-4 pt-4 border-t border-stone-200 flex items-baseline justify-between">
            <span className="text-sm text-[#57534E]">Tổng cộng</span>
            <span className="text-2xl font-semibold tabular-nums">{total ? `${fmt(total.toNumber())} ₫` : '—'}</span>
          </div>
          <p className="text-xs text-[#57534E] mt-1">Đã gồm thuế & phí. Cọc 30% khi xác nhận.</p>
          <Link
            href={bookHref}
            className="mt-5 h-11 w-full inline-flex items-center justify-center rounded-md bg-[#1B6B78] text-white text-sm font-semibold hover:bg-[#134E58] transition-colors"
          >
            Đặt phòng
          </Link>
          <p className="text-xs text-[#57534E] mt-3">Không cần đăng nhập. Xác nhận ngay với lễ tân.</p>
        </aside>
      </div>
    </div>
  );
};
