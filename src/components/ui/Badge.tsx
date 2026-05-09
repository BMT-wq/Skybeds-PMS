// src/components/ui/Badge.tsx
// Badge hiển thị trạng thái với màu sắc

import React from 'react';
import { cn } from '@/lib/utils';

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'default';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  className?: string;
}

// Tự động xác định variant dựa trên nội dung text
export function getStatusVariant(status: string): BadgeVariant {
  const s = status?.toLowerCase() || '';
  if (['đã xác nhận', 'hoàn thành', 'đã thanh toán', 'hoạt động', 'trống', 'available'].some(v => s.includes(v))) return 'success';
  if (['đã nhận phòng', 'đang xử lý', 'đang dọn', 'tiếp nhận', 'một phần', 'checkin', 'cleaning'].some(v => s.includes(v))) return 'info';
  if (['chờ xử lý', 'chờ', 'cần dọn', 'bảo trì', 'chưa thanh toán', 'chờ thanh toán', 'cao'].some(v => s.includes(v))) return 'warning';
  if (['đã hủy', 'không hoạt động', 'lỗi', 'khẩn cấp'].some(v => s.includes(v))) return 'danger';
  return 'default';
}

const variantStyles: Record<BadgeVariant, string> = {
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  danger:  'bg-red-50 text-red-700 border-red-200',
  info:    'bg-blue-50 text-blue-700 border-blue-200',
  default: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const Badge: React.FC<BadgeProps> = ({ label, variant, className }) => {
  const resolvedVariant = variant ?? getStatusVariant(label);
  return (
    <span className={cn(
      'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border',
      variantStyles[resolvedVariant],
      className
    )}>
      {label}
    </span>
  );
};
