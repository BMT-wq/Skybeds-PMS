'use client';

import { useState } from 'react';
import { Dashboard } from '@/page-components/Dashboard';
import { setupMasterData } from '@/services/roomService';

export default function Page() {
  const [seeding, setSeeding] = useState(false);

  const handleSeedMasterData = async () => {
    try {
      setSeeding(true);
      await setupMasterData();
      alert('Cài đặt hệ thống (Master Seed) thành công! Các hạng phòng và phòng đã được thiết lập. (Lưu ý: Bạn nên xóa dữ liệu cũ trên Firebase Console nếu cần)');
    } catch (error: any) {
      console.error(error);
      alert('Lỗi cài đặt hệ thống: ' + error.message);
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Nút bấm tạm thời khởi tạo dữ liệu hệ thống */}
      <div className="bg-slate-800 text-white px-6 py-3 flex justify-between items-center shadow-md z-50 relative">
        <p className="text-sm font-medium">Developer Tools (Tạm thời)</p>
        <button 
          onClick={handleSeedMasterData} 
          disabled={seeding}
          className="bg-[#4EB5C3] hover:bg-[#3da4b2] text-white px-5 py-2 rounded-lg text-sm font-bold transition-colors disabled:opacity-50"
        >
          {seeding ? 'Đang xử lý Batch...' : 'Cài đặt hệ thống (Master Seed)'}
        </button>
      </div>
      
      {/* Content chính */}
      <div className="flex-1">
        <Dashboard />
      </div>
    </div>
  );
}
