import { Suspense } from 'react';
import { GuestBookingForm } from '@/page-components/GuestBookingForm';

export default function BookPage() {
  return (
    <Suspense fallback={<div className="max-w-6xl mx-auto px-5 py-20 text-sm text-[#57534E]">Đang tải...</div>}>
      <GuestBookingForm />
    </Suspense>
  );
}
