'use client';

import { Dashboard } from '@/page-components/Dashboard';

export default function Page() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Content chính */}
      <div className="flex-1">
        <Dashboard />
      </div>
    </div>
  );
}
