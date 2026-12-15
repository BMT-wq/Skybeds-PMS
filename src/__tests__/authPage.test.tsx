import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthModal } from '@/components/guest/AuthModal';

const push = vi.fn();
const login = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ login }),
}));

describe('AuthModal ở chế độ trang /login', () => {
  it('nhân viên đăng nhập xong vào /admin (kể cả khi from="/")', async () => {
    login.mockResolvedValue({
      success: true,
      user: { id: 'NV001', email: 'admin@skybeds.com', fullName: 'Super Admin', role: 'Admin' },
    });
    const { container } = render(<AuthModal open page from="/" />);
    fireEvent.change(screen.getByPlaceholderText('email@example.com'), { target: { value: 'admin@skybeds.com' } });
    fireEvent.change(screen.getByPlaceholderText('Tối thiểu 6 ký tự'), { target: { value: 'admin123' } });
    fireEvent.submit(container.querySelector('form')!);
    await waitFor(() => expect(push).toHaveBeenCalledWith('/admin'));
  });

  it('đăng ký: mật khẩu xác nhận không khớp thì không gọi API', async () => {
    global.fetch = vi.fn() as never;
    render(<AuthModal open page defaultTab="register" />);
    fireEvent.change(screen.getByPlaceholderText('Nguyễn Văn A'), { target: { value: 'Nguyễn Văn A' } });
    fireEvent.change(screen.getByPlaceholderText('0901234567'), { target: { value: '0901234567' } });
    fireEvent.change(screen.getByPlaceholderText('email@example.com'), { target: { value: 'a@b.com' } });
    fireEvent.change(screen.getByPlaceholderText('Tối thiểu 6 ký tự'), { target: { value: 'matkhau1' } });
    fireEvent.change(screen.getByPlaceholderText('Nhập lại mật khẩu'), { target: { value: 'matkhau2' } });
    fireEvent.submit(screen.getByPlaceholderText('Nhập lại mật khẩu').closest('form')!);
    expect(await screen.findByText('Mật khẩu xác nhận không khớp.')).toBeTruthy();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
