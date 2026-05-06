'use client';
// src/page-components/Housekeeping.tsx – Buồng phòng

import React, { useState, useEffect } from 'react';
import { Eye, Edit, Trash2, CheckCircle } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, query, orderBy, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const STATUS_OPTIONS = ['Chờ xử lý', 'Đang thực hiện', 'Hoàn thành'];
const PRIORITY_OPTIONS = ['Thường', 'Cao', 'Khẩn cấp'];

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'Hoàn thành': return 'success';
    case 'Đang thực hiện': return 'info';
    case 'Chờ xử lý': return 'warning';
    default: return 'default';
  }
};

const getPriorityVariant = (priority: string) => {
  switch (priority) {
    case 'Khẩn cấp': return 'danger';
    case 'Cao': return 'warning';
    case 'Thường': return 'default';
    default: return 'default';
  }
};

const COLUMNS = [
  { key: 'displayId', label: 'Mã' },
  { key: 'room', label: 'Phòng' },
  { key: 'task', label: 'Công việc' },
  { key: 'assignedTo', label: 'Nhân viên' },
  { key: 'priority', label: 'Độ ưu tiên', render: (v: string) => <Badge label={v} variant={getPriorityVariant(v)} /> },
  { key: 'status', label: 'Trạng thái', render: (v: string) => <Badge label={v} variant={getStatusVariant(v)} /> },
  { key: 'requestedAtStr', label: 'Thời gian yêu cầu' },
];

export const Housekeeping: React.FC = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view'>('create');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const initialForm = { room: '', task: '', assignedTo: '', priority: 'Thường', status: 'Chờ xử lý', notes: '' };
  const [form, setForm] = useState(initialForm);

  // Lắng nghe dữ liệu realtime từ Firebase
  useEffect(() => {
    const q = query(collection(db, 'housekeeping_tasks'), orderBy('requestedAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const tasks = snapshot.docs.map((docSnap, index) => {
        const docData = docSnap.data();
        let requestedAtStr = '';
        if (docData.requestedAt instanceof Timestamp) {
          requestedAtStr = docData.requestedAt.toDate().toLocaleString('vi-VN');
        } else {
          requestedAtStr = docData.requestedAt || '';
        }
        
        return {
          id: docSnap.id,
          displayId: `HK${String(index + 1).padStart(3, '0')}`,
          ...docData,
          requestedAtStr
        };
      });
      setData(tasks);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching housekeeping tasks:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const openModal = (mode: 'create' | 'edit' | 'view', row?: any) => {
    setModalMode(mode);
    if (row) {
      setSelectedId(row.id);
      setForm({
        room: row.room || '',
        task: row.task || '',
        assignedTo: row.assignedTo || '',
        priority: row.priority || 'Thường',
        status: row.status || 'Chờ xử lý',
        notes: row.notes || ''
      });
    } else {
      setSelectedId(null);
      setForm(initialForm);
    }
    setModalOpen(true);
  };

  const handleComplete = async (row: any) => {
    try {
      const docRef = doc(db, 'housekeeping_tasks', row.id);
      await updateDoc(docRef, {
        status: 'Hoàn thành',
        completedAt: Timestamp.now()
      });
    } catch (error) {
      console.error("Error updating status:", error);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('Bạn có chắc chắn muốn xóa nhiệm vụ này?')) {
      try {
        await deleteDoc(doc(db, 'housekeeping_tasks', id));
      } catch (error) {
        console.error("Error deleting task:", error);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modalMode === 'view') {
      setModalOpen(false);
      return;
    }

    try {
      if (modalMode === 'create') {
        await addDoc(collection(db, 'housekeeping_tasks'), {
          ...form,
          requestedAt: Timestamp.now()
        });
      } else if (modalMode === 'edit' && selectedId) {
        const docRef = doc(db, 'housekeeping_tasks', selectedId);
        await updateDoc(docRef, { ...form });
      }
      setModalOpen(false);
    } catch (error) {
      console.error("Error saving task:", error);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Buồng phòng</h1>
        <p className="text-slate-500 text-sm mt-1">Quản lý vệ sinh, bảo trì và các yêu cầu buồng phòng</p>
      </div>

      <DataTable
        title="Danh sách nhiệm vụ"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={['room', 'assignedTo', 'task', 'displayId']}
        filterKey="status"
        filterOptions={STATUS_OPTIONS}
        onAdd={() => openModal('create')}
        addLabel="Tạo nhiệm vụ"
        actions={(row) => (
          <>
            <button onClick={() => openModal('view', row)} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg" title="Xem chi tiết">
              <Eye className="w-4 h-4" />
            </button>
            <button onClick={() => openModal('edit', row)} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg" title="Chỉnh sửa">
              <Edit className="w-4 h-4" />
            </button>
            <button onClick={() => handleDelete(row.id)} className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg" title="Xóa">
              <Trash2 className="w-4 h-4" />
            </button>
            {row.status !== 'Hoàn thành' && (
              <button onClick={() => handleComplete(row)} className="p-1.5 hover:bg-green-50 text-green-500 rounded-lg" title="Đánh dấu hoàn thành">
                <CheckCircle className="w-4 h-4" />
              </button>
            )}
          </>
        )}
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={modalMode === 'create' ? 'Tạo nhiệm vụ buồng phòng' : modalMode === 'edit' ? 'Chỉnh sửa nhiệm vụ' : 'Chi tiết nhiệm vụ'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Phòng *</label>
              <input required disabled={modalMode === 'view'} value={form.room} onChange={e => setForm({...form, room: e.target.value})} placeholder="VD: 101" className="input-field w-full" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Nhân viên phụ trách *</label>
              <input required disabled={modalMode === 'view'} value={form.assignedTo} onChange={e => setForm({...form, assignedTo: e.target.value})} placeholder="Tên nhân viên" className="input-field w-full" />
            </div>
          </div>
          
          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Công việc *</label>
            <input required disabled={modalMode === 'view'} value={form.task} onChange={e => setForm({...form, task: e.target.value})} placeholder="Dọn phòng hàng ngày" className="input-field w-full" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Độ ưu tiên</label>
              <select disabled={modalMode === 'view'} value={form.priority} onChange={e => setForm({...form, priority: e.target.value})} className="input-field w-full">
                {PRIORITY_OPTIONS.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Trạng thái</label>
              <select disabled={modalMode === 'view'} value={form.status} onChange={e => setForm({...form, status: e.target.value})} className="input-field w-full">
                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          
          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Ghi chú</label>
            <textarea disabled={modalMode === 'view'} value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} rows={3} className="input-field resize-none w-full" placeholder="Ghi chú thêm..." />
          </div>
          
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            {modalMode === 'view' ? (
              <button type="button" onClick={() => setModalOpen(false)} className="px-5 py-2 text-sm bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 font-semibold">Đóng</button>
            ) : (
              <>
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600">Hủy</button>
                <button type="submit" className="px-5 py-2 text-sm bg-[#4EB5C3] text-white rounded-lg hover:bg-[#3da4b2] font-semibold">Lưu</button>
              </>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
};

