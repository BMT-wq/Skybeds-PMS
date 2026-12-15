// src/lib/guestImages.ts
// Ảnh mặc định cho Guest Portal khi Firestore chưa có `images`.
import type React from 'react';

const FALLBACK = '/images/room-std.jpg';

export const DEFAULT_ROOM_IMAGES: Record<string, string> = {
  STD: '/images/room-std.jpg',
  DLX: '/images/room-dlx.jpg',
  SUP: '/images/room-sup.jpg',
  SUT: '/images/room-sut.jpg',
};

/** Ảnh đại diện của hạng phòng: ảnh admin nhập, nếu chưa có thì dùng ảnh nội bộ */
export const roomImage = (code: string, images?: string[]): string =>
  images?.find(Boolean) || DEFAULT_ROOM_IMAGES[code] || FALLBACK;

/** Thay ảnh lỗi bằng ảnh nội bộ, tránh lặp vô hạn nếu ảnh nội bộ cũng lỗi */
export const handleImageError = (e: React.SyntheticEvent<HTMLImageElement>) => {
  const img = e.currentTarget;
  if (img.dataset.fallback) return;
  img.dataset.fallback = '1';
  img.src = FALLBACK;
};
