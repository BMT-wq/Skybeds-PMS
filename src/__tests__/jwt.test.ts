// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { decodeJwt, decodeProtectedHeader } from 'jose';
import { signSession, verifySession } from '@/lib/jwt';

const payload = { userId: 'NV001', email: 'nv@skybeds.com', fullName: 'Nguyễn Văn A', role: 'Admin' };

beforeEach(() => vi.stubEnv('JWT_SECRET', 'unit-test-secret'));
afterEach(() => vi.unstubAllEnvs());

describe('jwt', () => {
  it('ký HS256, hạn 7 ngày và verify đúng payload', async () => {
    const token = await signSession(payload);
    expect(decodeProtectedHeader(token).alg).toBe('HS256');
    const decoded = decodeJwt(token);
    expect(decoded.exp! - decoded.iat!).toBe(7 * 24 * 60 * 60);
    expect(await verifySession(token)).toMatchObject(payload);
  });

  it('từ chối token bị sửa, token ký bằng secret khác và token rỗng', async () => {
    const token = await signSession(payload);
    const tampered = `${token.slice(0, -2)}xx`;
    expect(await verifySession(tampered)).toBeNull();
    expect(await verifySession(undefined)).toBeNull();

    vi.stubEnv('JWT_SECRET', 'secret-khac');
    expect(await verifySession(token)).toBeNull();
  });

  it('production thiếu JWT_SECRET thì không ký và không verify', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('JWT_SECRET', '');
    await expect(signSession(payload)).rejects.toThrow(/JWT_SECRET/);
    expect(await verifySession('abc.def.ghi')).toBeNull();
  });
});
