'use client';

/**
 * MODULE: THU NGÂN (CASHIER)
 * Chức năng: Xử lý thanh toán, xuất hóa đơn, thời gian thực với Firebase Firestore.
 */

import React, { useState, useEffect } from 'react';
import { Eye, Trash2, Printer, Download, CheckCircle2 } from 'lucide-react';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Toast, ToastState } from '@/components/ui/Toast';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { db } from '@/lib/firebase';
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  Timestamp,
  doc,
  deleteDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { Reservation, Room } from '@/types';

// --- 1. Định nghĩa Interface ---
interface Invoice {
  id: string;
  ma_hd?: string;         // Từ Cashier submit
  ma_hoa_don?: string;    // Từ Seed data
  ten_khach?: string;     // Từ Cashier submit
  ho_ten_khach?: string;  // Từ Seed data
  so_phong?: string;
  ngay_den?: string;
  ngay_di?: string;
  ngay_thanh_toan?: string;
  tien_phong?: number;    // Từ Cashier submit
  tien_dich_vu?: number;  // Từ Cashier submit
  phu_thu?: number;       // Từ Seed data
  giam_gia?: number;      // Từ Seed data
  giam_tru?: number;      // Từ Cashier submit
  tien_coc?: number;
  tong_cong: number | string;
  hinh_thuc_tt?: string;  // Từ Cashier submit
  phuong_thuc?: string;   // Từ Seed data
  trang_thai: string;
  createdAt?: any;
}

const STATUS_OPTIONS = ['Chờ thanh toán', 'Thanh toán một phần', 'Đã thanh toán', 'Đã hủy'];
const PAYMENT_METHODS = ['Tiền mặt', 'Thẻ tín dụng', 'Chuyển khoản ngân hàng', 'MoMo', 'Ví điện tử khác'];

// Cấu hình QR thanh toán
const BANK_ACCOUNT = '10001746818'; // STK: 1000 1746 818
const BANK_NAME = 'TPBank';
const ACCOUNT_HOLDER = 'Skybeds Hotel';

export const Cashier: React.FC = () => {
  const [data, setData] = useState<Invoice[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedReservationId, setSelectedReservationId] = useState<string>('');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  
  // Invoice Preview State
  const [showInvoicePreview, setShowInvoicePreview] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<Invoice | null>(null);

  // Map: ma_booking => reservation (dùng để join dữ liệu khi invoice thiếu trường)
  const [reservationsMap, setReservationsMap] = useState<Record<string, any>>({});

  const [form, setForm] = useState({
    phu_thu_dich_vu: '',
    giam_tru: '',
    hinh_thuc_tt: 'Tiền mặt',
  });

  // --- Lắng nghe dữ liệu thời gian thực ---
  useEffect(() => {
    // 1. Invoices
    const qInvoices = query(collection(db, "invoices"), orderBy("createdAt", "desc"));
    const unsubInvoices = onSnapshot(qInvoices, (snapshot) => {
      setData(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Invoice[]);
      setLoading(false);
    }, (error) => {
      console.error("Lỗi kết nối Firestore (Invoices):", error);
      setLoading(false);
    });

    // 2. Reservations (Only Checked-in) – dùng cho modal dropdown
    const qRes = query(collection(db, 'reservations'), where('trang_thai_booking', '==', 'Checked-in'));
    const unsubRes = onSnapshot(qRes, snap => {
      setReservations(snap.docs.map(d => ({ id: d.id, ...d.data() })) as Reservation[]);
    });

    // 3. ALL Reservations – dùng để join với invoice (lookup bằng ma_booking)
    const qAllRes = query(collection(db, 'reservations'));
    const unsubAllRes = onSnapshot(qAllRes, snap => {
      const map: Record<string, any> = {};
      snap.docs.forEach(d => {
        const data = d.data();
        if (data.ma_booking) {
          map[data.ma_booking] = { id: d.id, ...data };
        }
      });
      setReservationsMap(map);
    });

    // 4. Rooms
    const qRooms = query(collection(db, 'rooms'));
    const unsubRooms = onSnapshot(qRooms, snap => {
      setRooms(snap.docs.map(d => ({ id: d.id, ...d.data() })) as (Room & {id: string})[]);
    });

    return () => { unsubInvoices(); unsubRes(); unsubAllRes(); unsubRooms(); };
  }, []);

  // --- Logic Tính Tiền Tự Động ---
  const booking = reservations.find(r => r.id === selectedReservationId);
  // Find room to get the actual price if needed, casting to any since Room type might not have id in some definitions
  const room = rooms.find(r => r.so_phong === booking?.so_phong) as (Room & {id?: string}) | undefined;

  const daysDiff = (start: string, end: string) => {
    const diffTime = new Date(end).getTime() - new Date(start).getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
    return diffDays > 0 ? diffDays : 1;
  };

  const nights = booking ? daysDiff(booking.ngay_den, booking.ngay_di) : 0;
  
  // Tính giá phòng: Ưu tiên lấy giá phòng chuẩn từ collection rooms, nếu không có thì lấy tổng tiền / số đêm
  const roomPricePerNight = room?.gia_phong ? Number(room.gia_phong) : (booking ? Number(booking.tong_tien) / nights : 0);
  const calculatedRoomPrice = nights * roomPricePerNight;
  
  const phuThu = Number(form.phu_thu_dich_vu) || 0;
  const giamTru = Number(form.giam_tru) || 0;
  const tienCoc = Number(booking?.tien_coc) || 0;
  const calculatedTotal = calculatedRoomPrice + phuThu - giamTru - tienCoc;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReservationId || !booking) {
      setToast({ type: 'error', message: 'Vui lòng chọn phòng để Check-out' });
      return;
    }

    setSubmitting(true);
    try {
      const batch = writeBatch(db);

      // 1. Tạo Invoice
      const invoiceRef = doc(collection(db, "invoices"));
      const randomCode = `HD-${Math.floor(1000 + Math.random() * 9000)}`;
      const invoicePayload = {
        ma_hd: randomCode,
        ten_khach: booking.ho_ten_khach,
        so_phong: booking.so_phong,
        ngay_den: booking.ngay_den,
        ngay_di: booking.ngay_di,
        ngay_thanh_toan: new Date().toISOString().split('T')[0],
        tien_phong: calculatedRoomPrice,
        tien_dich_vu: phuThu,
        giam_tru: giamTru,
        tien_coc: tienCoc,
        tong_cong: calculatedTotal,
        hinh_thuc_tt: form.hinh_thuc_tt,
        trang_thai: 'Đã thanh toán',
        createdAt: Timestamp.now()
      };
      batch.set(invoiceRef, invoicePayload);

      // 2. Cập nhật Reservation -> Completed
      if (booking.id) {
        const resRef = doc(db, "reservations", booking.id);
        batch.update(resRef, { trang_thai_booking: 'Completed' });
      }

      // 3. Cập nhật Room -> Dirty
      if (room && room.id) {
        const roomRef = doc(db, "rooms", room.id);
        batch.update(roomRef, { trang_thai_vat_ly: 'Dirty' });

        // 4. TỰ ĐỘNG TẠO NHIỆM VỤ BUỒNG PHÒNG (Housekeeping Task)
        const hkTaskRef = doc(collection(db, "housekeeping_tasks"));
        batch.set(hkTaskRef, {
          room: booking.so_phong,
          task: 'Dọn phòng trống (Checkout)',
          assignedTo: '', // Chờ phân công
          priority: 'Cao',
          status: 'Chờ xử lý',
          requestedAt: Timestamp.now(),
          notes: `Tự động tạo khi khách trả phòng (HĐ: ${randomCode})`
        });
      }

      await batch.commit();

      // Show Invoice Preview instead of just alert
      const finalInvoice = { ...invoicePayload, id: invoiceRef.id };
      setActiveInvoice(finalInvoice);
      setShowInvoicePreview(true);

      setModalOpen(false);
      resetForm();
    } catch (error) {
      console.error("Lỗi khi lưu dữ liệu:", error);
      setToast({ type: 'error', message: 'Không thể thanh toán. Vui lòng thử lại!' });
    } finally { 
      setSubmitting(false); 
    }
  };

  const handleDelete = (id: string) => setDeleteId(id);

  const confirmDelete = async () => {
    if (!deleteId) return;
    const id = deleteId;
    setDeleteId(null);
    try {
      await deleteDoc(doc(db, "invoices", id));
      setToast({ type: 'success', message: 'Đã xóa hóa đơn.' });
    } catch (error) {
      console.error("Lỗi khi xóa:", error);
      setToast({ type: 'error', message: 'Xóa thất bại!' });
    }
  };

  const handleView = (res: Invoice) => {
    setActiveInvoice(res);
    setShowInvoicePreview(true);
  };

  const handlePrint = () => {
    window.print();
  };

  const resetForm = () => {
    setSelectedReservationId('');
    setForm({ phu_thu_dich_vu: '', giam_tru: '', hinh_thuc_tt: 'Tiền mặt' });
  };

  const COLUMNS = [
    { 
      key: 'ma_hoa_don', label: 'Mã HĐ',
      render: (_: any, row: any) => {
        const code = row.ma_hd || row.ma_hoa_don || '—';
        return <span className="font-bold text-[#4EB5C3] font-mono">{code}</span>;
      }
    },
    { 
      key: 'ten_khach', label: 'Tên khách',
      render: (_: any, row: any) => row.ten_khach || row.ho_ten_khach || '—'
    },
    { 
      key: 'so_phong', label: 'Phòng',
      render: (_: any, row: any) => {
        // Invoice có thể không có so_phong -> join từ reservationsMap
        const res = reservationsMap[row.ma_booking || row.ma_hd || row.ma_hoa_don];
        return row.so_phong || res?.so_phong || '—';
      }
    },
    { 
      key: 'ngay_den', label: 'Ngày đến',
      render: (_: any, row: any) => {
        const res = reservationsMap[row.ma_booking || row.ma_hd || row.ma_hoa_don];
        return row.ngay_den || res?.ngay_den || '—';
      }
    },
    { 
      key: 'ngay_di', label: 'Ngày đi',
      render: (_: any, row: any) => {
        const res = reservationsMap[row.ma_booking || row.ma_hd || row.ma_hoa_don];
        return row.ngay_di || res?.ngay_di || '—';
      }
    },
    { 
      key: 'tien_phong', label: 'Tiền phòng',
      render: (_: any, row: any) => {
        // Nếu invoice thiếu tien_phong -> tính từ reservation.tong_tien
        const res = reservationsMap[row.ma_booking || row.ma_hd || row.ma_hoa_don];
        const v = row.tien_phong ?? (res ? Number(res.tong_tien) : 0);
        return <div className="text-right w-full">{Number(v).toLocaleString('vi-VN')} ₫</div>;
      }
    },
    { 
      key: 'tien_dich_vu', label: 'Dịch vụ',
      render: (_: any, row: any) => {
        const v = row.tien_dich_vu ?? row.phu_thu ?? 0;
        return <div className="text-right w-full">{Number(v).toLocaleString('vi-VN')} ₫</div>;
      }
    },
    { 
      key: 'tong_cong', label: 'Tổng cộng',
      render: (_: any, row: any) => {
        const v = row.tong_cong ?? 0;
        return <div className="text-right w-full font-bold text-slate-900">{Number(v).toLocaleString('vi-VN')} ₫</div>;
      }
    },
    { 
      key: 'hinh_thuc_tt', label: 'Hình thức TT',
      render: (_: any, row: any) => row.hinh_thuc_tt || row.phuong_thuc || '—'
    },
    { key: 'trang_thai', label: 'Trạng thái', render: (v: string) => <Badge label={v} /> },
  ];


  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">Thu ngân</h1>
          <p className="text-slate-500 text-sm mt-1">Xử lý thanh toán, xuất hóa đơn • Dữ liệu Real-time</p>
        </div>
      </div>

      <DataTable
        title="Danh sách hóa đơn"
        columns={COLUMNS}
        data={data}
        loading={loading}
        searchKeys={['ma_hd', 'ten_khach', 'so_phong']}
        filterKey="trang_thai"
        filterOptions={STATUS_OPTIONS}
        dateRangeKey="ngay_thanh_toan"
        onAdd={() => { resetForm(); setModalOpen(true); }}
        addLabel="Trả phòng & Xuất hóa đơn"
        actions={(row) => (
          <div className="flex items-center gap-1">
            <button onClick={() => handleView(row)} className="p-1.5 hover:bg-blue-50 text-blue-500 rounded-lg transition-colors" title="Xem">
              <Eye className="w-4 h-4" />
            </button>
            <button onClick={() => handleDelete(row.id)} className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg transition-colors" title="Xóa">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      />

      <Modal 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        title="Trả phòng & Xuất hóa đơn" 
        size="lg"
      >
        <form onSubmit={handleSubmit} className="p-0 md:p-2 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Dropdown Chọn phòng (Chỉ hiển thị Checked-in) */}
            <div className="col-span-2">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Chọn phòng cần Check-out *</label>
              <select 
                required 
                value={selectedReservationId} 
                onChange={e => setSelectedReservationId(e.target.value)} 
                className="input-field w-full font-bold text-[#4EB5C3]"
              >
                <option value="">-- Chọn phòng --</option>
                {reservations.map(r => (
                  <option key={r.id} value={r.id!}>
                    Phòng {r.so_phong} - {r.ho_ten_khach}
                  </option>
                ))}
                {reservations.length === 0 && (
                  <option value="" disabled>Không có phòng nào đang Checked-in</option>
                )}
              </select>
            </div>

            {/* Read-only Data */}
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Họ tên khách</label>
              <input readOnly value={booking?.ho_ten_khach || ''} className="input-field w-full bg-slate-100 text-slate-600 cursor-not-allowed" placeholder="Tự động điền..." />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Tiền cọc đã thu</label>
              <input readOnly value={tienCoc > 0 ? tienCoc.toLocaleString('vi-VN') + ' ₫' : ''} className="input-field w-full bg-slate-100 text-slate-600 cursor-not-allowed" placeholder="Tự động điền..." />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Ngày đến</label>
              <input readOnly type="date" value={booking?.ngay_den || ''} className="input-field w-full bg-slate-100 text-slate-600 cursor-not-allowed" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Ngày đi</label>
              <input readOnly type="date" value={booking?.ngay_di || ''} className="input-field w-full bg-slate-100 text-slate-600 cursor-not-allowed" />
            </div>

            <div className="col-span-2">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Tiền phòng ({nights} đêm)</label>
              <input readOnly value={calculatedRoomPrice > 0 ? calculatedRoomPrice.toLocaleString('vi-VN') : ''} className="input-field w-full bg-slate-100 text-slate-600 cursor-not-allowed font-semibold" placeholder="Tự động tính..." />
            </div>

            {/* Editable Fields */}
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Phụ thu dịch vụ (VNĐ)</label>
              <input type="number" min={0} value={form.phu_thu_dich_vu} onChange={e => setForm({...form, phu_thu_dich_vu: e.target.value})} className="input-field w-full" placeholder="Minibar, Giặt ủi..." />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Giảm trừ / Chiết khấu (VNĐ)</label>
              <input type="number" min={0} value={form.giam_tru} onChange={e => setForm({...form, giam_tru: e.target.value})} className="input-field w-full" placeholder="Nhập số tiền..." />
            </div>

            <div className="col-span-2">
              <label className="text-xs font-bold text-slate-500 mb-1.5 block uppercase tracking-wider">Hình thức thanh toán</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {PAYMENT_METHODS.map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setForm({...form, hinh_thuc_tt: m})}
                    className={`py-2.5 px-2 rounded-xl text-xs font-bold border-2 transition-all text-center ${
                      form.hinh_thuc_tt === m
                        ? m === 'MoMo' ? 'border-pink-500 bg-pink-50 text-pink-600' : 'border-[#4EB5C3] bg-[#4EB5C3]/10 text-[#4EB5C3]'
                        : 'border-slate-200 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    {m === 'MoMo' ? '📱 MoMo' : m === 'Chuyển khoản ngân hàng' ? '🏦 Ngân hàng' : m}
                  </button>
                ))}
              </div>
            </div>

            {/* --- QR Code Panel --- */}
            {(form.hinh_thuc_tt === 'Chuyển khoản ngân hàng' || form.hinh_thuc_tt === 'MoMo') && calculatedTotal > 0 && (
              <div className="col-span-2 rounded-2xl overflow-hidden border-2 border-dashed border-slate-200 bg-gradient-to-br from-slate-50 to-white">
                <div className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Quét mã QR để thanh toán</p>
                      <p className={`text-sm font-bold mt-0.5 ${form.hinh_thuc_tt === 'MoMo' ? 'text-pink-600' : 'text-[#4EB5C3]'}`}>
                        {form.hinh_thuc_tt === 'MoMo' ? 'Ví MoMo' : `${BANK_NAME} — STK: 1000 1746 818`}
                      </p>
                    </div>
                    {/* Số tiền nổi bật */}
                    <div className="text-right">
                      <p className="text-[10px] text-slate-400">Số tiền cần chuyển</p>
                      <p className={`text-xl font-black ${form.hinh_thuc_tt === 'MoMo' ? 'text-pink-600' : 'text-[#4EB5C3]'}`}>
                        {calculatedTotal.toLocaleString('vi-VN')} ₫
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-4 items-center">
                    {/* QR Image */}
                    <div className="flex-shrink-0 relative">
                      {form.hinh_thuc_tt === 'Chuyển khoản ngân hàng' ? (
                        /* VietQR API – tự động gắn số tiền vào QR */
                        <img
                          src={`https://img.vietqr.io/image/TPB-${BANK_ACCOUNT}-compact2.png?amount=${calculatedTotal}&addInfo=Thanh+toan+phong+${booking?.so_phong || ''}&accountName=${encodeURIComponent(ACCOUNT_HOLDER)}`}
                          alt="QR Ngân hàng"
                          className="w-36 h-36 rounded-xl object-cover shadow-md"
                          onError={(e) => {
                            // Fallback về ảnh tĩnh nếu VietQR API không tải được
                            (e.target as HTMLImageElement).src = '/images/qr-bank.jpg';
                          }}
                        />
                      ) : (
                        <img
                          src="/images/qr-momo.jpg"
                          alt="QR MoMo"
                          className="w-36 h-36 rounded-xl object-cover shadow-md"
                        />
                      )}
                      <div className={`absolute -bottom-2 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full text-[10px] font-bold text-white ${
                        form.hinh_thuc_tt === 'MoMo' ? 'bg-pink-500' : 'bg-[#4EB5C3]'
                      }`}>
                        {form.hinh_thuc_tt === 'MoMo' ? 'MoMo' : BANK_NAME}
                      </div>
                    </div>

                    {/* Thông tin chuyển khoản */}
                    <div className="flex-1 space-y-2">
                      {form.hinh_thuc_tt === 'Chuyển khoản ngân hàng' ? (
                        <>
                          <div className="bg-white rounded-lg p-3 border border-slate-100">
                            <p className="text-[10px] text-slate-400 mb-0.5">Ngân hàng</p>
                            <p className="text-sm font-bold text-slate-800">{BANK_NAME}</p>
                          </div>
                          <div className="bg-white rounded-lg p-3 border border-slate-100">
                            <p className="text-[10px] text-slate-400 mb-0.5">Số tài khoản</p>
                            <p className="text-sm font-bold text-slate-800 font-mono tracking-wider">1000 1746 818</p>
                          </div>
                          <div className="bg-white rounded-lg p-3 border border-slate-100">
                            <p className="text-[10px] text-slate-400 mb-0.5">Nội dung chuyển</p>
                            <p className="text-sm font-bold text-[#4EB5C3]">
                              Thanh toan phong {booking?.so_phong || '...'}
                            </p>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="bg-white rounded-lg p-3 border border-slate-100">
                            <p className="text-[10px] text-slate-400 mb-0.5">Ví MoMo</p>
                            <p className="text-sm font-bold text-slate-800">Quét mã QR MoMo</p>
                          </div>
                          <div className="bg-pink-50 rounded-lg p-3 border border-pink-100">
                            <p className="text-[10px] text-pink-400 mb-0.5">Số tiền</p>
                            <p className="text-base font-black text-pink-600">
                              {calculatedTotal.toLocaleString('vi-VN')} ₫
                            </p>
                          </div>
                          <p className="text-[10px] text-slate-400">Nhập số tiền thủ công nếu QR không tự điền</p>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Bảng Tổng Kết Tính Tiền */}
            <div className="col-span-2 bg-slate-50 p-4 rounded-xl flex flex-col gap-2 border border-slate-200 mt-2 shadow-inner">
              <div className="flex justify-between text-sm text-slate-500">
                <span>Tiền phòng:</span>
                <span>{calculatedRoomPrice.toLocaleString('vi-VN')} ₫</span>
              </div>
              <div className="flex justify-between text-sm text-slate-500">
                <span>Phụ thu dịch vụ:</span>
                <span className="text-amber-600">+ {phuThu.toLocaleString('vi-VN')} ₫</span>
              </div>
              <div className="flex justify-between text-sm text-slate-500">
                <span>Giảm trừ:</span>
                <span className="text-rose-600">- {giamTru.toLocaleString('vi-VN')} ₫</span>
              </div>
              <div className="flex justify-between text-sm text-slate-500">
                <span>Tiền cọc:</span>
                <span className="text-emerald-600">- {tienCoc.toLocaleString('vi-VN')} ₫</span>
              </div>
              <div className="flex justify-between items-center border-t border-slate-200 pt-3 mt-1">
                <span className="font-black text-slate-800 uppercase tracking-wide">Tổng cần thu:</span>
                <span className="font-black text-[22px] text-[#4EB5C3]">{calculatedTotal.toLocaleString('vi-VN')} ₫</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-5 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors">Đóng</button>
            <button type="submit" disabled={submitting || !selectedReservationId} className="px-6 py-2 bg-[#4EB5C3] text-white rounded-xl text-sm font-bold hover:bg-[#3da4b2] transition-all shadow-lg shadow-cyan-500/20 disabled:opacity-60">
              {submitting ? 'Đang xử lý...' : 'Xác nhận Thanh toán & Trả phòng'}
            </button>
          </div>
        </form>
      </Modal>

      {/* --- INVOICE PREVIEW MODAL --- */}
      <Modal
        isOpen={showInvoicePreview}
        onClose={() => setShowInvoicePreview(false)}
        title="Hóa đơn thanh toán"
        size="lg"
      >
        {activeInvoice && (
          <div className="space-y-6">
            {/* Invoice Header (Printable) */}
            <div id="printable-invoice" className="p-8 bg-white border border-slate-200 rounded-2xl shadow-sm print:border-none print:shadow-none print:p-0">
              <div className="flex justify-between items-start border-b border-slate-100 pb-8 mb-8">
                <div>
                  <h2 className="text-3xl font-black text-[#4EB5C3] uppercase tracking-tighter mb-1">SKYBEDS HOTEL</h2>
                  <p className="text-xs text-slate-500 font-medium">123 Street Name, Da Nang, Viet Nam</p>
                  <p className="text-xs text-slate-500 font-medium">Hotline: +84 123 456 789</p>
                </div>
                <div className="text-right">
                  <h3 className="text-xl font-bold text-slate-900 uppercase mb-1">HÓA ĐƠN</h3>
                  <p className="text-sm font-mono font-bold text-[#4EB5C3]">{activeInvoice.ma_hd || activeInvoice.ma_hoa_don}</p>
                  <p className="text-xs text-slate-400 mt-1">{activeInvoice.ngay_thanh_toan}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-8 mb-10">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Thông tin khách hàng</p>
                  <p className="text-sm font-bold text-slate-800">{activeInvoice.ten_khach || activeInvoice.ho_ten_khach}</p>
                  <p className="text-xs text-slate-500 mt-1">Phòng: {activeInvoice.so_phong}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Thông tin lưu trú</p>
                  <p className="text-xs text-slate-600">Ngày đến: {activeInvoice.ngay_den}</p>
                  <p className="text-xs text-slate-600 mt-1">Ngày đi: {activeInvoice.ngay_di}</p>
                </div>
              </div>

              <table className="w-full mb-8 text-sm">
                <thead>
                  <tr className="border-y border-slate-100">
                    <th className="py-4 text-left font-bold text-slate-500 uppercase tracking-wider">Mô tả</th>
                    <th className="py-4 text-right font-bold text-slate-500 uppercase tracking-wider">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  <tr>
                    <td className="py-4 text-slate-700">Tiền phòng (Lưu trú)</td>
                    <td className="py-4 text-right font-medium text-slate-900">{Number(activeInvoice.tien_phong || 0).toLocaleString('vi-VN')} ₫</td>
                  </tr>
                  <tr>
                    <td className="py-4 text-slate-700">Phụ thu & Dịch vụ</td>
                    <td className="py-4 text-right font-medium text-slate-900">{Number(activeInvoice.tien_dich_vu || activeInvoice.phu_thu || 0).toLocaleString('vi-VN')} ₫</td>
                  </tr>
                  {activeInvoice.giam_tru ? (
                    <tr>
                      <td className="py-4 text-slate-500 italic">Giảm trừ / Chiết khấu</td>
                      <td className="py-4 text-right font-medium text-rose-500">-{Number(activeInvoice.giam_tru).toLocaleString('vi-VN')} ₫</td>
                    </tr>
                  ) : null}
                  {activeInvoice.tien_coc ? (
                    <tr>
                      <td className="py-4 text-slate-500 italic">Tiền đặt cọc (Đã trừ)</td>
                      <td className="py-4 text-right font-medium text-emerald-600">-{Number(activeInvoice.tien_coc).toLocaleString('vi-VN')} ₫</td>
                    </tr>
                  ) : null}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-900">
                    <td className="py-6 text-base font-bold text-slate-900">TỔNG THANH TOÁN</td>
                    <td className="py-6 text-2xl font-black text-[#4EB5C3] text-right">{Number(activeInvoice.tong_cong).toLocaleString('vi-VN')} ₫</td>
                  </tr>
                </tfoot>
              </table>

              <div className="flex justify-between items-end">
                <div className="text-[10px] text-slate-400 italic">
                  * Hóa đơn này có giá trị xác nhận thanh toán.<br />
                  Cảm ơn quý khách đã sử dụng dịch vụ của Skybeds Hotel!
                </div>
                <div className="text-center w-32">
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-12">Người lập phiếu</p>
                  <p className="text-xs font-bold text-slate-800">Skybeds Staff</p>
                </div>
              </div>
            </div>

            {/* Modal Actions (Hidden when printing) */}
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 print:hidden">
              <button
                onClick={() => setShowInvoicePreview(false)}
                className="px-5 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Đóng
              </button>
              <button
                onClick={handlePrint}
                className="flex items-center gap-2 px-6 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 transition-all shadow-lg"
              >
                <Printer className="w-4 h-4" />
                In hóa đơn
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={!!deleteId}
        title="Xóa hóa đơn"
        message="Bạn có chắc chắn muốn xóa hóa đơn này không?"
        confirmLabel="Xóa"
        danger
        onConfirm={confirmDelete}
        onClose={() => setDeleteId(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />

      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-invoice, #printable-invoice * {
            visibility: visible;
          }
          #printable-invoice {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
};
