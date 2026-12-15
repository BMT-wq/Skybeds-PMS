// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const txGet = vi.fn();
const txSet = vi.fn();

vi.mock('@/lib/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: vi.fn(() => ({})),
  Timestamp: { now: () => 'now' },
  runTransaction: (_db: unknown, fn: (tx: unknown) => Promise<boolean>) =>
    fn({ get: txGet, set: txSet }),
}));

import { POST } from '@/app/api/auth/register/route';

const request = (body: unknown, ip: string) =>
  new Request('http://localhost/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  });

const valid = { fullName: 'Nguyễn Văn A', email: 'A@B.com', phone: '0901234567', password: 'matkhau1' };

beforeEach(() => {
  txGet.mockReset();
  txSet.mockClear();
});

describe('POST /api/auth/register', () => {
  it('tạo tài khoản với role Guest bị server ép cứng', async () => {
    txGet.mockResolvedValue({ exists: () => false });
    const res = await POST(request(valid, '1.0.0.1'));
    expect(res.status).toBe(200);
    const payload = txSet.mock.calls[0][1];
    expect(payload.role).toBe('Guest');
    expect(payload.email).toBe('a@b.com');
    expect(payload.password).toMatch(/^\$2[aby]\$/);
  });

  it('email đã tồn tại trả 409 và không ghi', async () => {
    txGet.mockResolvedValue({ exists: () => true });
    const res = await POST(request(valid, '1.0.0.2'));
    expect(res.status).toBe(409);
    expect(txSet).not.toHaveBeenCalled();
  });

  it('mật khẩu ngắn trả 400 trước khi đụng Firestore', async () => {
    const res = await POST(request({ ...valid, password: '123' }, '1.0.0.3'));
    expect(res.status).toBe(400);
    expect(txGet).not.toHaveBeenCalled();
  });
});
