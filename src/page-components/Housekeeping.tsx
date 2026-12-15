'use client';
// src/page-components/Housekeeping.tsx – Buồng phòng

import React, { useState, useEffect, useMemo } from 'react';
import { Eye, Edit, Trash2, CheckCircle, BellRing } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Toast, ToastState } from '@/components/ui/Toast';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, query, orderBy, where, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';

const STATUS_OPTIONS = ['Chờ xử lý', 'Đang thực hiện', 'Hoàn thành'];
const PRIORITY_OPTIONS = ['Thường', 'Cao', 'Khẩn cấp'];
const STAFF_LIST = ['Nguyễn Văn A', 'Trần Thị B', 'Lê Văn C'];
const TASK_OPTIONS = ['Dọn phòng trống (Checkout)', 'Dọn phòng khách đang ở (Make up)', 'Bổ sung Minibar', 'Xử lý sự cố kỹ thuật'];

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
  { key: 'room', label: 'Phòng', render: (v: string) => <span className="font-bold text-[#4EB5C3]">{v}</span> },
  { key: 'task', label: 'Công việc' },
  { key: 'assignedTo', label: 'Nhân viên' },
  { key: 'priority', label: 'Độ ưu tiên', render: (v: string) => <Badge label={v} variant={getPriorityVariant(v)} /> },
  { key: 'status', label: 'Trạng thái', render: (v: string) => <Badge label={v} variant={getStatusVariant(v)} /> },
  { key: 'requestedAtStr', label: 'Thời gian yêu cầu' },
];

export const Housekeeping: React.FC = () => {
  const [data, setData] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [reservations, setReservations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view'>('create');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // State cho bộ lọc tùy chỉnh
  const todayString = new Date().toLocaleDateString('sv').slice(0, 10); // YYYY-MM-DD in local time
  const [filterDate, setFilterDate] = useState<string>(todayString);
  const [filterStaff, setFilterStaff] = useState<string>('');
  const [realStaffList, setRealStaffList] = useState<string[]>([]);
  const { user } = useAuth();
  
  // Kiểm tra quyền: Nhân viên buồng phòng không được tạo/sửa/xóa nhiệm vụ
  const canManageTask = user?.role !== 'Buồng phòng';

  const initialForm = { room: '', task: '', assignedTo: '', priority: 'Thường', status: 'Chờ xử lý', notes: '' };
  const [form, setForm] = useState(initialForm);

  // Logic UI Thông minh: Tự động đổi Priority khi Task thay đổi
  useEffect(() => {
    if (form.task === 'Dọn phòng trống (Checkout)') {
      setForm(prev => ({ ...prev, priority: 'Cao' }));
    }
  }, [form.task]);

  // Lắng nghe dữ liệu realtime từ Firebase
  useEffect(() => {
    const q = query(collection(db, 'housekeeping_tasks'), orderBy('requestedAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const tasks = snapshot.docs.map((docSnap, index) => {
        const docData = docSnap.data();
        let requestedAtStr = '';
        let dateStr = '';
        
        if (docData.requestedAt instanceof Timestamp) {
          const d = docData.requestedAt.toDate();
          requestedAtStr = d.toLocaleString('vi-VN');
          dateStr = d.toLocaleDateString('sv').slice(0, 10); // Lấy định dạng YYYY-MM-DD
        } else if (docData.requestedAt) {
          requestedAtStr = docData.requestedAt;
          const d = new Date(docData.requestedAt);
          if (!isNaN(d.getTime())) {
            dateStr = d.toLocaleDateString('sv').slice(0, 10);
          }
        }
        
        return {
          id: docSnap.id,
          displayId: `HK${String(index + 1).padStart(3, '0')}`,
          ...docData,
          requestedAtStr,
          dateStr
        };
      });
      setData(tasks);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching housekeeping tasks:", error);
      setLoading(false);
    });

    const qRooms = query(collection(db, 'rooms'));
    const unsubRooms = onSnapshot(qRooms, snap => {
      setRooms(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const qReservations = query(
      collection(db, 'reservations'), 
      where('trang_thai_booking', 'in', ['Checked-in', 'Đã nhận phòng'])
    );
    const unsubReservations = onSnapshot(qReservations, snap => {
      setReservations(snap.docs.map(doc => doc.data()));
    });

    // Lấy danh sách nhân viên Buồng phòng từ Quản lý người dùng
    const qStaff = query(collection(db, 'users'), where('role', '==', 'Buồng phòng'));
    const unsubStaff = onSnapshot(qStaff, snap => {
      const staffNames = snap.docs.map(d => d.data().fullName || d.data().id);
      setRealStaffList(staffNames);
    });

    return () => {
      unsubscribe();
      unsubRooms();
      unsubReservations();
      unsubStaff();
    };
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
      // 1. Cập nhật trạng thái nhiệm vụ dọn dẹp
      const docRef = doc(db, 'housekeeping_tasks', row.id);
      await updateDoc(docRef, {
        status: 'Hoàn thành',
        completedAt: Timestamp.now()
      });

      // 2. Cập nhật trạng thái phòng vật lý
      // Đảm bảo so khớp kiểu dữ liệu chuỗi và xóa khoảng trắng
      const roomNumber = String(row.room || '').trim();
      const roomDoc = rooms.find(r => String(r.so_phong || '').trim() === roomNumber);

      if (roomDoc && roomDoc.id) {
        // Kiểm tra xem thực sự có khách đang ở không (phòng Checked-in)
        // reservations ở đây đã được lọc sẵn chỉ lấy 'Checked-in' ở useEffect
        const activeBooking = reservations.find(r => String(r.so_phong || '').trim() === roomNumber);
        
        // Nếu không có khách đang ở thực tế, chuyển trạng thái vật lý về Available
        if (!activeBooking) {
          await updateDoc(doc(db, 'rooms', roomDoc.id), { 
            trang_thai_vat_ly: 'Available' 
          });
        }
      }
    } catch (error) {
      console.error("Error updating housekeeping status:", error);
    }
  };

  const handleAccept = async (row: any) => {
    try {
      // 1. Cập nhật trạng thái nhiệm vụ sang 'Đang xử lý'
      const docRef = doc(db, 'housekeeping_tasks', row.id);
      await updateDoc(docRef, {
        status: 'Đang xử lý',
        acceptedAt: Timestamp.now()
      });

      // 2. Cập nhật trạng thái phòng vật lý sang 'Cleaning'
      const roomNumber = String(row.room || '').trim();
      const roomDoc = rooms.find(r => String(r.so_phong || '').trim() === roomNumber);

      if (roomDoc && roomDoc.id) {
        // Cập nhật trạng thái dọn dẹp để Lễ tân biết
        await updateDoc(doc(db, 'rooms', roomDoc.id), { 
          trang_thai_vat_ly: 'Cleaning' 
        });
      }
    } catch (error) {
      console.error("Error accepting housekeeping task:", error);
    }
  };

  const handleDelete = (id: string) => setDeleteId(id);

  const confirmDelete = async () => {
    if (!deleteId) return;
    const id = deleteId;
    setDeleteId(null);
    try {
      await deleteDoc(doc(db, 'housekeeping_tasks', id));
      setToast({ type: 'success', message: 'Đã xóa nhiệm vụ.' });
    } catch (error) {
      console.error("Error deleting task:", error);
      setToast({ type: 'error', message: 'Xóa nhiệm vụ thất bại!' });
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

  // Áp dụng bộ lọc tùy chỉnh
  const filteredData = useMemo(() => {
    return data.filter(item => {
      if (filterDate && item.dateStr !== filterDate) return false;
      if (filterStaff && item.assignedTo !== filterStaff) return false;
      return true;
    });
  }, [data, filterDate, filterStaff]);

  // Lấy các phòng đang Dirty hoặc Occupied (Đã xử lý Ghost Status)
  const computedRooms = useMemo(() => {
    return rooms.map(room => {
      let displayStatus = room.trang_thai_vat_ly;
      const activeBooking = reservations.find(r => r.so_phong === room.so_phong);
      
      if (displayStatus === 'Occupied' && !activeBooking) {
        displayStatus = 'Dirty';
      } else if (activeBooking && displayStatus !== 'Occupied') {
        displayStatus = 'Occupied';
      }
      return { ...room, computedStatus: displayStatus };
    });
  }, [rooms, reservations]);

  const availableRooms = computedRooms.filter(r => ['Dirty', 'Occupied'].includes(r.computedStatus));

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">Buồng phòng</h1>
          <p className="text-slate-500 text-sm mt-1">Quản lý vệ sinh, bảo trì và các yêu cầu buồng phòng</p>
        </div>
      </div>

      <DataTable
        title="Danh sách nhiệm vụ"
        columns={COLUMNS}
        data={filteredData}
        loading={loading}
        searchKeys={['room', 'assignedTo', 'task', 'displayId']}
        filterKey="status"
        filterOptions={STATUS_OPTIONS}
        onAdd={canManageTask ? () => openModal('create') : undefined}
        addLabel="Tạo nhiệm vụ"
        toolbarChildren={
          <>
            <div className="flex items-center gap-2">
              <input 
                type="date" 
                value={filterDate}
                onChange={e => setFilterDate(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#4EB5C3]/20 text-slate-600"
                title="Lọc theo ngày"
              />
            </div>
            <select
              value={filterStaff}
              onChange={e => setFilterStaff(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#4EB5C3]/20 text-slate-600"
              title="Lọc theo nhân viên"
            >
              <option value="">Tất cả nhân viên</option>
              {realStaffList.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            {(filterDate || filterStaff) && (
              <button
                onClick={() => { setFilterDate(''); setFilterStaff(''); }}
                className="text-xs font-semibold text-slate-400 hover:text-slate-600 underline underline-offset-2 ml-1"
              >
                Bỏ lọc
              </button>
            )}
          </>
        }
        actions={(row) => (
          <div className="flex items-center gap-1">
            <button onClick={() => openModal('view', row)} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg transition-colors" title="Xem chi tiết">
              <Eye className="w-4 h-4" />
            </button>
            
            {canManageTask && (
              <>
                <button onClick={() => openModal('edit', row)} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg transition-colors" title="Chỉnh sửa">
                  <Edit className="w-4 h-4" />
                </button>
                <button onClick={() => handleDelete(row.id)} className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg transition-colors" title="Xóa">
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
            
            {/* Nút Tiếp nhận: Chỉ hiện khi trạng thái là Chờ xử lý */}
            {row.status === 'Chờ xử lý' && (
              <button 
                onClick={() => handleAccept(row)} 
                className="p-1.5 hover:bg-amber-50 text-amber-600 rounded-lg transition-colors" 
                title="Tiếp nhận nhiệm vụ"
              >
                <BellRing className="w-4 h-4" />
              </button>
            )}

            {/* Nút Hoàn thành: Chỉ hiện khi trạng thái là Đang xử lý */}
            {row.status === 'Đang xử lý' && (
              <button 
                onClick={() => handleComplete(row)} 
                className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg transition-colors" 
                title="Xác nhận hoàn thành"
              >
                <CheckCircle className="w-4 h-4" />
              </button>
            )}

            {row.status === 'Hoàn thành' && (
              <span className="p-1.5 text-slate-300" title="Đã hoàn tất">
                <CheckCircle className="w-4 h-4" />
              </span>
            )}
          </div>
        )}
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={modalMode === 'create' ? 'Tạo nhiệm vụ buồng phòng' : modalMode === 'edit' ? 'Chỉnh sửa nhiệm vụ' : 'Chi tiết nhiệm vụ'}>
        <form onSubmit={handleSubmit} className="p-0 md:p-2 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Phòng *</label>
              <select 
                required 
                disabled={modalMode === 'view'} 
                value={form.room} 
                onChange={e => setForm({...form, room: e.target.value})} 
                className="input-field w-full font-bold text-[#4EB5C3]"
              >
                <option value="">-- Chọn phòng --</option>
                {/* Khi ở chế độ edit/view, vẫn hiển thị option cũ nếu phòng đó không còn trong danh sách */}
                {form.room && !availableRooms.find(r => r.so_phong === form.room) && (
                  <option value={form.room}>Phòng {form.room}</option>
                )}
                {availableRooms.map(r => (
                  <option key={r.so_phong} value={r.so_phong}>
                    Phòng {r.so_phong} — {r.computedStatus}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Nhân viên phụ trách *</label>
              <select 
                required 
                disabled={modalMode === 'view'} 
                value={form.assignedTo} 
                onChange={e => setForm({...form, assignedTo: e.target.value})} 
                className="input-field w-full"
              >
                <option value="">-- Chọn nhân viên --</option>
                {realStaffList.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          
          <div>
            <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Công việc *</label>
            <select 
              required 
              disabled={modalMode === 'view'} 
              value={form.task} 
              onChange={e => setForm({...form, task: e.target.value})} 
              className="input-field w-full"
            >
              <option value="">-- Chọn loại công việc --</option>
              {TASK_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Độ ưu tiên</label>
              <select disabled={modalMode === 'view'} value={form.priority} onChange={e => setForm({...form, priority: e.target.value})} className="input-field w-full font-semibold">
                {PRIORITY_OPTIONS.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Trạng thái</label>
              <select disabled={modalMode === 'view'} value={form.status} onChange={e => setForm({...form, status: e.target.value})} className="input-field w-full">
                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          
          <div>
            <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Ghi chú</label>
            <textarea disabled={modalMode === 'view'} value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} rows={3} className="input-field resize-none w-full" placeholder="Ghi chú thêm (VD: Khách yêu cầu dọn trước 10h sáng)..." />
          </div>
          
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            {modalMode === 'view' ? (
              <button type="button" onClick={() => setModalOpen(false)} className="px-5 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors">Đóng</button>
            ) : (
              <>
                <button type="button" onClick={() => setModalOpen(false)} className="px-5 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors">Hủy</button>
                <button type="submit" className="px-6 py-2 bg-[#4EB5C3] text-white rounded-xl text-sm font-bold hover:bg-[#3da4b2] transition-all shadow-lg shadow-cyan-500/20">Lưu nhiệm vụ</button>
              </>
            )}
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={!!deleteId}
        title="Xóa nhiệm vụ"
        message="Bạn có chắc chắn muốn xóa nhiệm vụ này?"
        confirmLabel="Xóa"
        danger
        onConfirm={confirmDelete}
        onClose={() => setDeleteId(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
};

