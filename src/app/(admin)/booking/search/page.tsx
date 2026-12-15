import { Suspense } from 'react';
import { BookingSearch } from '@/page-components/BookingSearch';

export default function Page() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-500">Đang tải...</div>}>
      <BookingSearch />
    </Suspense>
  );
}
