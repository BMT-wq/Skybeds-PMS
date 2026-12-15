'use client';
// src/components/ui/Toast.tsx
// Thông báo nổi, tự ẩn sau 3 giây, thay cho window.alert

import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastState {
  type: ToastType;
  message: string;
}

const styles: Record<ToastType, { box: string; icon: React.ReactNode }> = {
  success: { box: 'bg-emerald-50 border-emerald-200 text-emerald-800', icon: <CheckCircle2 className="w-5 h-5 shrink-0" /> },
  error:   { box: 'bg-red-50 border-red-200 text-red-800',             icon: <AlertCircle className="w-5 h-5 shrink-0" /> },
  info:    { box: 'bg-blue-50 border-blue-200 text-blue-800',          icon: <Info className="w-5 h-5 shrink-0" /> },
};

interface ToastProps {
  toast: ToastState | null;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ toast, onClose }) => {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;
  const { box, icon } = styles[toast.type];

  return (
    <div className="fixed bottom-4 right-4 z-[80] w-[calc(100%-2rem)] max-w-sm" role="status" aria-live="polite">
      <div className={`flex items-start gap-3 px-4 py-3 rounded-xl border shadow-lg ${box}`}>
        {icon}
        <p className="flex-1 text-sm font-medium whitespace-pre-line">{toast.message}</p>
        <button onClick={onClose} aria-label="Đóng thông báo" className="p-0.5 hover:opacity-70 transition-opacity">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
