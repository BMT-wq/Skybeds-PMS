'use client';
// src/page-components/UtilitiesForecast.tsx – Dự báo công suất

import React, { useState, useEffect } from 'react';
import { DataTable } from '@/components/ui/DataTable';
import { collection, onSnapshot, query, orderBy, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const COLUMNS = [
  { key: 'displayId',           label: 'MÃ' },
  { key: 'dateStr',             label: 'NGÀY' },
  { key: 'confirmedBookings',   label: 'ĐP XÁC NHẬN' },
  { key: 'tentativeBookings',   label: 'ĐP TẠM THỜI' },
  { key: 'expectedArrivals',    label: 'DỰ KIẾN ĐẾN' },
  { key: 'expectedDepartures',  label: 'DỰ KIẾN ĐI' },
  { key: 'projectedOccupancy',  label: 'CÔNG SUẤT DỰ BÁO', render: (v: number) => <span className="font-bold text-[#4EB5C3]">{v || 0}%</span> },
  { key: 'projectedRevenue',    label: 'DOANH THU DỰ BÁO', render: (v: number) => <span className="font-semibold">{v?.toLocaleString('vi-VN')} đ</span> },
  { key: 'notes',               label: 'GHI CHÚ' },
];

export const UtilitiesForecast: React.FC = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Sắp xếp tăng dần theo ngày để thể hiện đúng tính chất dự báo tương lai
    const q = query(collection(db, 'occupancy_forecast'), orderBy('date', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const forecastData = snapshot.docs.map((docSnap, index) => {
        const docData = docSnap.data();
        let dateStr = docData.date;
        
        // Convert Timestamp to string if needed
        if (docData.date instanceof Timestamp) {
          dateStr = docData.date.toDate().toLocaleDateString('vi-VN');
        }

        return {
          id: docSnap.id,
          displayId: docData.ma || docData.id || `FC${String(index + 1).padStart(3, '0')}`,
          ...docData,
          dateStr: dateStr || '',
        };
      });
      setData(forecastData);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching occupancy forecast:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dự báo công suất</h1>
        <p className="text-slate-500 text-sm mt-1">Phân tích và dự báo công suất phòng 7 ngày tới</p>
      </div>
      <DataTable
        title="Bảng dự báo 7 ngày"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={['displayId', 'dateStr']}
      />
    </div>
  );
};
