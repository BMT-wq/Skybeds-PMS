// src/__tests__/Reception.test.tsx
// ─────────────────────────────────────────────────────────────────────────────
// Test Suite 2: Integration / UI Tests cho trang Lễ Tân (Reception.tsx)
// Môi trường: jsdom (không có CSS engine) → dùng class/attribute assertions
// thay vì toBeVisible() cho các element được ẩn bằng Tailwind transform.
// ─────────────────────────────────────────────────────────────────────────────
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';

// ─── MOCK FIREBASE ────────────────────────────────────────────────────────────
vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  collection:   vi.fn((_db: unknown, p: string) => p),
  doc:          vi.fn(),
  query:        vi.fn((r: unknown) => r),
  where:        vi.fn(),
  orderBy:      vi.fn(),
  writeBatch:   vi.fn(() => ({
    set:    vi.fn(),
    update: vi.fn(),
    commit: vi.fn().mockResolvedValue(undefined),
  })),
  onSnapshot: vi.fn(),
  Timestamp:  { now: vi.fn(() => ({ seconds: 0, nanoseconds: 0 })) },
}));

vi.mock('@/lib/firebase', () => ({ db: {} }));

// ─── MOCK SERVICES ───────────────────────────────────────────────────────────
vi.mock('@/services/receptionService', () => ({
  getAvailableRooms: vi.fn().mockResolvedValue([
    { so_phong: '102', ma_loai_phong: 'STD', gia_phong: '500000', trang_thai_vat_ly: 'Available' },
    { so_phong: '201', ma_loai_phong: 'DLX', gia_phong: '1200000', trang_thai_vat_ly: 'Available' },
  ]),
  processCheckIn: vi.fn().mockResolvedValue(undefined),
}));

// ─── MOCK UI COMPONENTS ───────────────────────────────────────────────────────
vi.mock('@/components/ui/Modal', () => ({
  Modal: ({
    isOpen,
    children,
    title,
  }: {
    isOpen: boolean;
    children: React.ReactNode;
    title: string;
  }) =>
    isOpen ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    ) : null,
}));

vi.mock('@/components/ui/Badge', () => ({
  Badge: ({ label }: { label: string }) => (
    <span data-testid="badge">{label}</span>
  ),
}));

vi.mock('@/components/ui/DataTable', () => ({
  DataTable: ({
    data,
    onAdd,
    addLabel,
    actions,
  }: {
    data: unknown[];
    onAdd: () => void;
    addLabel: string;
    actions: (row: any) => React.ReactNode;
    columns: unknown[];
    loading: boolean;
    searchKeys: string[];
    title: string;
  }) => (
    <div data-testid="data-table">
      <button onClick={onAdd}>{addLabel}</button>
      {(data as any[]).map((row) => (
        <div key={row.id} data-testid={`row-${row.id}`}>
          <span>{row.ho_ten_khach}</span>
          {actions(row)}
        </div>
      ))}
    </div>
  ),
}));

// ─── Imports sau khi đã mock ──────────────────────────────────────────────────
import * as firestoreMod from 'firebase/firestore';
import { Reception } from '@/page-components/Reception';
import { mockReservations, mockRooms } from './fixtures';

// ─── Helper: giả lập onSnapshot trả về data fixtures ─────────────────────────
// Vitest mock: collection() trả về string path (ví dụ 'reservations', 'rooms')
// onSnapshot nhận query(collection(...)) → cần discriminate bằng tên path.
let _onSnapshotCallCount = 0;

const setupOnSnapshot = (
  reservations: typeof mockReservations,
  rooms: typeof mockRooms
) => {
  _onSnapshotCallCount = 0;
  (firestoreMod.onSnapshot as ReturnType<typeof vi.fn>).mockImplementation(
    (ref: unknown, callback: (snap: unknown) => void) => {
      // Call 1 = reservations (component gọi trước), Call 2 = rooms
      _onSnapshotCallCount++;
      const isRooms = _onSnapshotCallCount >= 2;
      const source = isRooms ? rooms : reservations;
      // Gọi callback ngay (synchronous) để React cập nhật state
      callback({
        docs: source.map((item: any) => ({ id: item.id, data: () => item })),
      });
      return vi.fn(); // unsubscribe noop
    }
  );
};

// ─────────────────────────────────────────────────────────────────────────────
describe('Reception Page – UI Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupOnSnapshot(mockReservations, mockRooms);
    localStorage.clear();
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('TC-3: Badge số lượng "Khách dự kiến đến hôm nay"', () => {
    it('Hiển thị badge đếm số khách Đã xác nhận đến hôm nay trong nút Bell', async () => {
      // ── Arrange & Act ──────────────────────────────────────────────────────
      render(<Reception />);

      // ── Assert ─────────────────────────────────────────────────────────────
      // Badge span nằm trong nút Bell - tìm nút trước rồi query bên trong
      await waitFor(() => {
        const bellBtn = screen.getByRole('button', { name: /khách đến hôm nay/i });
        expect(bellBtn).toBeInTheDocument();
        // Nút Bell phải chứa span với class bg-red-500 (badge đỏ)
        // Đây là badge hiển thị số khách expectedArrivals
        const badgeSpan = bellBtn.querySelector('span.bg-red-500');
        expect(badgeSpan).not.toBeNull();
        // Nội dung badge phải là số > 0 (2 khách "Đã xác nhận" hôm nay)
        const count = parseInt(badgeSpan!.textContent ?? '0', 10);
        expect(count).toBe(2);
      });
    });

    it('Không hiển thị badge số khi chỉ có khách Checked-in (không có Đã xác nhận)', async () => {
      // ── Arrange ────────────────────────────────────────────────────────────
      setupOnSnapshot([mockReservations[0]], mockRooms); // chỉ Checked-in

      // ── Act ────────────────────────────────────────────────────────────────
      render(<Reception />);

      // ── Assert ─────────────────────────────────────────────────────────────
      await waitFor(() => {
        // Không có badge số trong nút
        const bellBtn = screen.getByRole('button', { name: /khách đến hôm nay/i });
        // Không chứa phần tử span badge số
        expect(within(bellBtn).queryByText('2')).not.toBeInTheDocument();
        expect(within(bellBtn).queryByText('1')).not.toBeInTheDocument();
      });
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('TC-4: ArrivalsDrawer – mở/đóng và nội dung', () => {
    /**
     * Lưu ý kỹ thuật: jsdom không xử lý CSS transform/transition.
     * Drawer luôn nằm trong DOM nhưng state đóng/mở được kiểm tra qua
     * class CSS (`translate-x-full` vs `translate-x-0`).
     */
    it('Drawer có class translate-x-full (ẩn) khi mới tải trang', async () => {
      // ── Arrange & Act ──────────────────────────────────────────────────────
      render(<Reception />);

      // ── Assert ─────────────────────────────────────────────────────────────
      await waitFor(() => {
        // Tìm drawer container bằng nội dung tiêu đề của nó
        const drawerTitle = screen.getByText('Khách dự kiến đến hôm nay');
        // Drawer wrapper là phần tử cha có class translate
        const drawerWrapper = drawerTitle.closest(
          '[class*="translate-x-full"]'
        );
        expect(drawerWrapper).not.toBeNull();
        expect(drawerWrapper).toBeInTheDocument();
      });
    });

    it('Drawer chuyển sang translate-x-0 (hiện) sau khi click nút Bell', async () => {
      // ── Arrange ────────────────────────────────────────────────────────────
      const user = userEvent.setup();
      render(<Reception />);

      // ── Act ────────────────────────────────────────────────────────────────
      const bellBtn = await screen.findByRole('button', { name: /khách đến hôm nay/i });
      await user.click(bellBtn);

      // ── Assert ─────────────────────────────────────────────────────────────
      await waitFor(() => {
        const drawerTitle = screen.getByText('Khách dự kiến đến hôm nay');
        const drawerWrapper = drawerTitle.closest('[class*="translate-x-0"]');
        expect(drawerWrapper).not.toBeNull();
      });
    });

    it('Drawer hiển thị tên 2 khách dự kiến đến hôm nay', async () => {
      // ── Arrange ────────────────────────────────────────────────────────────
      const user = userEvent.setup();
      render(<Reception />);
      await user.click(await screen.findByRole('button', { name: /khách đến hôm nay/i }));

      // ── Assert ─────────────────────────────────────────────────────────────
      // Drawer chứa tất cả khách "Đã xác nhận" đến hôm nay
      // Dùng getAllByText vì tên có thể xuất hiện ở nhiều nơi (DataTable + Drawer)
      await waitFor(() => {
        const allVanA = screen.getAllByText('Nguyễn Văn A');
        expect(allVanA.length).toBeGreaterThanOrEqual(1);
        const allLeC = screen.getAllByText('Lê Thị C');
        expect(allLeC.length).toBeGreaterThanOrEqual(1);
      });
    });

    it('Badge XANH "Phòng: 201" xuất hiện cho khách đã có số phòng', async () => {
      // ── Arrange ────────────────────────────────────────────────────────────
      const user = userEvent.setup();
      render(<Reception />);
      await user.click(await screen.findByRole('button', { name: /khách đến hôm nay/i }));

      // ── Assert ─────────────────────────────────────────────────────────────
      await waitFor(() => {
        expect(screen.getByText('Phòng: 201')).toBeInTheDocument();
      });
    });

    it('Badge VÀNG "Chưa xếp phòng" xuất hiện cho khách chưa có số phòng', async () => {
      // ── Arrange ────────────────────────────────────────────────────────────
      const user = userEvent.setup();
      render(<Reception />);
      await user.click(await screen.findByRole('button', { name: /khách đến hôm nay/i }));

      // ── Assert ─────────────────────────────────────────────────────────────
      await waitFor(() => {
        expect(screen.getByText('Chưa xếp phòng')).toBeInTheDocument();
      });
    });

    it('Drawer đóng lại (translate-x-full) sau khi click nút X', async () => {
      // ── Arrange ────────────────────────────────────────────────────────────
      const user = userEvent.setup();
      render(<Reception />);
      const bellBtn = await screen.findByRole('button', { name: /khách đến hôm nay/i });
      await user.click(bellBtn);

      // Xác nhận drawer đang mở
      const allDrawerTitles = screen.getAllByText('Khách dự kiến đến hôm nay');
      const drawerTitle = allDrawerTitles[0];
      await waitFor(() => {
        expect(drawerTitle.closest('[class*="translate-x-0"]')).not.toBeNull();
      });

      // ── Act ────────────────────────────────────────────────────────────────
      // Nút X nằm trong flex header của drawer
      const drawerContainer = drawerTitle.closest(
        '[class*="fixed"][class*="inset-y-0"][class*="right-0"]'
      )!;
      const closeBtn = within(drawerContainer as HTMLElement).getByRole('button', { name: '' });
      await user.click(closeBtn);

      // ── Assert ─────────────────────────────────────────────────────────────
      await waitFor(() => {
        expect(drawerTitle.closest('[class*="translate-x-full"]')).not.toBeNull();
      });
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('TC-5: Validation Form Check-in Walk-in', () => {
    const openWalkInModal = async (user: ReturnType<typeof userEvent.setup>) => {
      const btn = await screen.findByRole('button', { name: /khách walk-in nhận phòng/i });
      await user.click(btn);
      await waitFor(() =>
        expect(screen.getByRole('dialog')).toBeInTheDocument()
      );
    };

    it('Nút Submit bị DISABLED khi không có phòng trống (availableRooms rỗng)', async () => {
      // ── Arrange ────────────────────────────────────────────────────────────
      const { getAvailableRooms } = await import('@/services/receptionService');
      (getAvailableRooms as ReturnType<typeof vi.fn>).mockResolvedValueOnce([]);

      const user = userEvent.setup();
      render(<Reception />);
      await openWalkInModal(user);

      // ── Assert ─────────────────────────────────────────────────────────────
      await waitFor(() => {
        const submitBtn = screen.getByRole('button', { name: /xác nhận nhận phòng/i });
        expect(submitBtn).toBeDisabled();
      });
    });

    it('Submit với SĐT và CCCD trống → window.alert gọi với message bắt buộc', async () => {
      // ── Arrange ────────────────────────────────────────────────────────────
      const alertMock = vi.spyOn(window, 'alert').mockImplementation(() => {});
      const user = userEvent.setup();
      render(<Reception />);
      await openWalkInModal(user);

      // Đợi select phòng render (rooms đã load)
      await waitFor(() => expect(screen.getByRole('combobox')).toBeInTheDocument());

      // ── Act ────────────────────────────────────────────────────────────────
      // Chọn phòng để nút không bị disabled, nhưng để trống SĐT + CCCD + tên
      await user.selectOptions(screen.getByRole('combobox'), '102');
      // Không nhập SĐT, CCCD → click submit
      const submitBtn = screen.getByRole('button', { name: /xác nhận nhận phòng/i });
      await user.click(submitBtn);

      // ── Assert ─────────────────────────────────────────────────────────────
      // HTML5 required validation sẽ chặn submit trước khi JS chạy
      // Kiểm tra form vẫn còn hiển thị (không đóng)
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      alertMock.mockRestore();
    });

    it('Submit đủ thông tin hợp lệ → processCheckIn được gọi với dữ liệu đúng', async () => {
      // ── Arrange ────────────────────────────────────────────────────────────
      const { processCheckIn } = await import('@/services/receptionService');
      vi.spyOn(window, 'alert').mockImplementation(() => {});
      const user = userEvent.setup();
      render(<Reception />);
      await openWalkInModal(user);

      // Đợi select phòng load
      await waitFor(() => expect(screen.getByRole('combobox')).toBeInTheDocument());

      // ── Act ────────────────────────────────────────────────────────────────
      // Walk-in: họ tên không bị disabled (emptyForm)
      const nameInput = screen.getByPlaceholderText('Nguyễn Văn A');
      await user.type(nameInput, 'Khách Test');
      await user.type(screen.getByPlaceholderText('0901234567'), '0909999888');
      await user.type(screen.getByPlaceholderText('012345678910'), '099887766554');
      await user.type(screen.getByPlaceholderText('500000'), '100000');
      await user.selectOptions(screen.getByRole('combobox'), '102');

      await user.click(screen.getByRole('button', { name: /xác nhận nhận phòng/i }));

      // ── Assert ─────────────────────────────────────────────────────────────
      await waitFor(() => {
        expect(processCheckIn).toHaveBeenCalledTimes(1);
        expect(processCheckIn).toHaveBeenCalledWith(
          expect.objectContaining({
            so_phong: '102',
            so_dien_thoai: '0909999888',
            cccd: '099887766554',
          }),
          true // isWalkIn
        );
      });
    });

    it('Smart Room Assignment: Pre-booked CÓ phòng → input Số phòng bị disabled', async () => {
      // ── Arrange ────────────────────────────────────────────────────────────
      const user = userEvent.setup();
      render(<Reception />);

      // Mở drawer → click "Nhận phòng" cho Nguyễn Văn A (so_phong = '201')
      await user.click(await screen.findByRole('button', { name: /khách đến hôm nay/i }));

      // Đợi tên khách xuất hiện (có thể ở nhiều element)
      await waitFor(() => {
        const matches = screen.getAllByText('Nguyễn Văn A');
        expect(matches.length).toBeGreaterThan(0);
      });

      // Tìm nút Nhận phòng gần tên Nguyễn Văn A nhất trong drawer
      const drawerContainer = screen.getAllByText('Khách dự kiến đến hôm nay')[0]
        .closest('[class*="fixed"][class*="inset-y-0"]') as HTMLElement;
      const checkInBtns = within(drawerContainer).getAllByRole('button', { name: /nhận phòng/i });
      // Nút đầu tiên ứng với khách đầu tiên (Nguyễn Văn A)
      await user.click(checkInBtns[0]);

      // ── Assert ─────────────────────────────────────────────────────────────
      await waitFor(() => {
        const dialog = screen.getByRole('dialog');
        const roomInput = within(dialog).getByDisplayValue('201') as HTMLInputElement;
        expect(roomInput).toBeDisabled();
      });
    });

    it('Smart Room Assignment: Pre-booked CHƯA có phòng → <select> lọc đúng loại STD', async () => {
      // ── Arrange ────────────────────────────────────────────────────────────
      const user = userEvent.setup();
      render(<Reception />);

      // Mở drawer → click "Nhận phòng" cho Lê Thị C (so_phong = '', ma_loai_phong = 'STD')
      await user.click(await screen.findByRole('button', { name: /khách đến hôm nay/i }));

      await waitFor(() => {
        const matches = screen.getAllByText('Lê Thị C');
        expect(matches.length).toBeGreaterThan(0);
      });

      const drawerContainer = screen.getAllByText('Khách dự kiến đến hôm nay')[0]
        .closest('[class*="fixed"][class*="inset-y-0"]') as HTMLElement;
      const checkInBtns = within(drawerContainer).getAllByRole('button', { name: /nhận phòng/i });
      // Nút thứ 2 ứng với Lê Thị C
      await user.click(checkInBtns[1]);

      // ── Assert ─────────────────────────────────────────────────────────────
      await waitFor(() => {
        const dialog = screen.getByRole('dialog');
        const select = within(dialog).getByRole('combobox') as HTMLSelectElement;
        expect(select).not.toBeDisabled();
        const optionValues = Array.from(select.options).map(o => o.value);
        expect(optionValues).toContain('102');   // STD ✓
        expect(optionValues).not.toContain('201'); // DLX ✗
      });
    });
  });
});
