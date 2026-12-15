// src/lib/jwt.ts – Ký/xác thực JWT HS256 (Edge-compatible, chỉ dùng jose)
import { SignJWT, jwtVerify } from 'jose';

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  role: string;
}

const secretKey = () => {
  // shortcut: fallback chỉ cho dev/local; production bắt buộc có JWT_SECRET
  const secret = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'skybeds-dev-only-secret');
  if (!secret) throw new Error('JWT_SECRET is required in production');
  return new TextEncoder().encode(secret);
};

export async function signSession(user: SessionPayload): Promise<string> {
  return new SignJWT({ ...user })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secretKey());
}

export const verifySession = async (token?: string | null): Promise<SessionPayload | null> => {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (
      typeof payload.userId !== 'string' || typeof payload.email !== 'string' ||
      typeof payload.fullName !== 'string' || typeof payload.role !== 'string'
    ) return null;
    return {
      userId: payload.userId,
      email: payload.email,
      fullName: payload.fullName,
      role: payload.role,
    };
  } catch {
    return null;
  }
};
