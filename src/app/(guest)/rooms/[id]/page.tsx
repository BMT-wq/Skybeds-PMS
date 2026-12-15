import { Suspense } from 'react';
import { GuestRoomDetail } from '@/page-components/GuestRoomDetail';

export default async function RoomDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="max-w-6xl mx-auto px-5 py-20 text-sm text-[#57534E]">Đang tải...</div>}>
      <GuestRoomDetail id={decodeURIComponent(id)} />
    </Suspense>
  );
}
