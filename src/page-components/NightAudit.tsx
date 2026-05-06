'use client';
// src/page-components/NightAudit.tsx – Kiểm toán đêm

import React, { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { collection, onSnapshot, query, orderBy, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'Hoàn thành': return 'success'; // Màu xanh lá
    case 'Đang xử lý': return 'warning'; // Màu vàng/cam
    default: return 'default';
  }
};

const COLUMNS = [
  { key: 'ma_kt',           label: 'MÃ KT' },
  { key: 'date',            label: 'NGÀY' },
  { key: 'occupiedRooms',   label: 'PHÒNG CÓ KHÁCH' },
  { key: 'totalRooms',      label: 'TỔNG PHÒNG' },
  { key: 'occupancyRate',   label: 'CÔNG SUẤT', render: (v: number) => `${v || 0}%` },
  { key: 'revenue',         label: 'DOANH THU', render: (v: number) => <span className="font-semibold">{v?.toLocaleString('vi-VN')} đ</span> },
  { key: 'arrivalCount',    label: 'ĐẾN' },
  { key: 'departureCount',  label: 'ĐI' },
  { key: 'noShowCount',     label: 'NO-SHOW' },
  { key: 'kiem_toan_vien',  label: 'KIỂM TOÁN VIÊN' },
  { key: 'status',          label: 'TRẠNG THÁI', render: (v: string) => <Badge label={v} variant={getStatusVariant(v)} /> },
];

export const NightAudit: React.FC = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Sắp xếp giảm dần theo ngày, giả định trường 'date' hoặc 'createdAt'
    const q = query(collection(db, 'night_audits'), orderBy('date', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const audits = snapshot.docs.map((docSnap) => {
        const docData = docSnap.data();
        
        // Chuyển đổi Firestore Timestamp nếu có trường hợp ngày là dạng Timestamp
        let dateStr = docData.date;
        if (docData.date instanceof Timestamp) {
          dateStr = docData.date.toDate().toLocaleDateString('vi-VN');
        }

        return {
          id: docSnap.id,
          ma_kt: docData.ma_kt || docData.id || docSnap.id, // Đảm bảo có ma_kt
          ...docData,
          date: dateStr,
          kiem_toan_vien: docData.kiem_toan_vien || docData.auditedBy || '', // Ánh xạ dự phòng
        };
      });
      setData(audits);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching night audits:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Kiểm toán đêm</h1>
        <p className="text-slate-500 text-sm mt-1">Báo cáo kiểm toán hàng đêm và công suất phòng</p>
      </div>
      <DataTable
        title="Lịch sử kiểm toán"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={['ma_kt', 'kiem_toan_vien']}
        filterKey="status"
        filterOptions={['Hoàn thành', 'Đang xử lý']}
      />
    </div>
  );
};

