'use client';
// src/components/ui/ConfirmModal.tsx
// Hộp thoại xác nhận thay cho window.confirm

import React from 'react';
import { Modal } from '@/components/ui/Modal';

interface ConfirmModalProps {
  isOpen: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title = 'Xác nhận',
  message,
  confirmLabel = 'Đồng ý',
  cancelLabel = 'Hủy',
  danger = false,
  onConfirm,
  onClose,
}) => (
  <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
    <p className="text-sm text-slate-600 whitespace-pre-line">{message}</p>
    <div className="flex justify-end gap-3 pt-6">
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 text-sm font-semibold text-slate-500 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors"
      >
        {cancelLabel}
      </button>
      <button
        type="button"
        onClick={onConfirm}
        className={`px-5 py-2 text-sm font-bold text-white rounded-xl transition-all ${
          danger ? 'bg-red-500 hover:bg-red-600' : 'bg-[#4EB5C3] hover:bg-[#3da4b2]'
        }`}
      >
        {confirmLabel}
      </button>
    </div>
  </Modal>
);
