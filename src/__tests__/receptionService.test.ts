// src/__tests__/receptionService.test.ts
// ─────────────────────────────────────────────────────────────────────────────
// Test Suite 1: Unit Tests cho receptionService.ts
// Kiểm tra logic writeBatch mà KHÔNG gọi lên Firestore thật
// ─────────────────────────────────────────────────────────────────────────────
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── MOCK FIREBASE ────────────────────────────────────────────────────────────
// vi.mock phải được khai báo trước mọi import sử dụng module này
vi.mock('firebase/firestore', () => {
  // Tạo các spy function để theo dõi lời gọi
  const mockBatchSet    = vi.fn();
  const mockBatchUpdate = vi.fn();
  const mockBatchCommit = vi.fn().mockResolvedValue(undefined);

  const mockWriteBatch = vi.fn(() => ({
    set:    mockBatchSet,
    update: mockBatchUpdate,
    commit: mockBatchCommit,
  }));

  return {
    getFirestore:  vi.fn(),
    collection:    vi.fn((_db: unknown, path: string) => ({ path })),
    doc:           vi.fn((_db: unknown, path: string, id: string) => ({ path, id })),
    getDocs:       vi.fn().mockResolvedValue({
      empty: false,
      docs: [{ id: 'room-doc-1', data: () => ({ so_phong: '101' }) }],
    }),
    query:         vi.fn((ref: unknown) => ref),
    where:         vi.fn(),
    orderBy:       vi.fn(),
    onSnapshot:    vi.fn(),
    writeBatch:    mockWriteBatch,
    Timestamp:     { now: vi.fn(() => ({ seconds: 0, nanoseconds: 0 })) },
    // Expose spies để test có thể truy cập
    __mockBatchSet:    mockBatchSet,
    __mockBatchUpdate: mockBatchUpdate,
    __mockBatchCommit: mockBatchCommit,
    __mockWriteBatch:  mockWriteBatch,
  };
});

vi.mock('@/lib/firebase', () => ({ db: {} }));

// ─── Import sau khi đã mock ───────────────────────────────────────────────────
import * as firestoreMod from 'firebase/firestore';
import { processCheckIn } from '@/services/receptionService';
import { mockReservations, mockRooms } from './fixtures';

// Helper lấy spy từ module đã mock
const getMockBatch = () => {
  const mod = firestoreMod as any;
  return {
    set:    mod.__mockBatchSet    as ReturnType<typeof vi.fn>,
    update: mod.__mockBatchUpdate as ReturnType<typeof vi.fn>,
    commit: mod.__mockBatchCommit as ReturnType<typeof vi.fn>,
  };
};

// ─────────────────────────────────────────────────────────────────────────────
describe('receptionService – processCheckIn()', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ───────────────────────────────────────────────────────────────────────────
  it('TC-1a: Walk-in → phải gọi batch.SET (tạo document mới)', async () => {
    // ── Arrange ──────────────────────────────────────────────────────────────
    const walkInData = {
      ...mockReservations[0],  // Trần Thị B – Walk-in
      id: undefined,           // Walk-in chưa có ID trong Firestore
    };

    // ── Act ──────────────────────────────────────────────────────────────────
    await processCheckIn(walkInData, true);

    // ── Assert ───────────────────────────────────────────────────────────────
    const { set, update } = getMockBatch();
    expect(set).toHaveBeenCalledTimes(1);
    expect(update).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ trang_thai_booking: expect.any(String) })
    );
    // Payload phải chứa trạng thái Checked-in
    const [, payload] = set.mock.calls[0];
    expect(payload).toMatchObject({ trang_thai_booking: 'Checked-in' });
  });

  // ───────────────────────────────────────────────────────────────────────────
  it('TC-1b: Pre-booked → phải gọi batch.UPDATE (cập nhật document cũ)', async () => {
    // ── Arrange ──────────────────────────────────────────────────────────────
    const preBookedData = mockReservations[1]; // Nguyễn Văn A – Pre-booked

    // ── Act ──────────────────────────────────────────────────────────────────
    await processCheckIn(preBookedData, false);

    // ── Assert ───────────────────────────────────────────────────────────────
    const { set, update } = getMockBatch();
    expect(set).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ trang_thai_booking: 'Checked-in' })
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  it('TC-2: processCheckIn phải gọi batch.UPDATE đổi phòng thành "Occupied"', async () => {
    // ── Arrange ──────────────────────────────────────────────────────────────
    const booking = mockReservations[1]; // so_phong: '201'

    // ── Act ──────────────────────────────────────────────────────────────────
    await processCheckIn(booking, false);

    // ── Assert ───────────────────────────────────────────────────────────────
    const { update } = getMockBatch();

    // Phải có ít nhất 1 lần update với trang_thai_vat_ly = 'Occupied'
    const roomUpdateCall = update.mock.calls.find(
      ([, data]: [unknown, Record<string, unknown>]) =>
        data?.trang_thai_vat_ly === 'Occupied'
    );
    expect(roomUpdateCall).toBeDefined();
  });

  // ───────────────────────────────────────────────────────────────────────────
  it('TC-3: Pre-booked thiếu id → phải throw Error', async () => {
    // ── Arrange ──────────────────────────────────────────────────────────────
    const badData = { ...mockReservations[1], id: undefined };

    // ── Act & Assert ─────────────────────────────────────────────────────────
    await expect(processCheckIn(badData, false)).rejects.toThrow(
      'Không tìm thấy ID của Booking để cập nhật!'
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  it('TC-4: tien_coc phải luôn được ép thành kiểu String trong payload', async () => {
    // ── Arrange ──────────────────────────────────────────────────────────────
    // Giả lập trường hợp tien_coc là Number (lỗi input)
    const bookingWithNumericDeposit = {
      ...mockReservations[0],
      id: undefined,
      tien_coc: 300000 as unknown as string, // Kiểu sai, service phải tự ép
    };

    // ── Act ──────────────────────────────────────────────────────────────────
    await processCheckIn(bookingWithNumericDeposit, true);

    // ── Assert ───────────────────────────────────────────────────────────────
    const { set } = getMockBatch();
    const [, payload] = set.mock.calls[0];
    expect(typeof payload.tien_coc).toBe('string');
    expect(payload.tien_coc).toBe('300000');
  });
});
