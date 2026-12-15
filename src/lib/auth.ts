// src/lib/auth.ts – Vai trò và luồng chuyển hướng, dùng chung cho client, API và middleware

export const SESSION_COOKIE = 'skybeds_session';

export const STAFF_ROLES = ['Admin', 'Lễ tân', 'Thu ngân', 'Buồng phòng', 'Kế toán'] as const;

export const ADMIN_PATHS = [
  '/admin', '/reception', '/cashier', '/housekeeping', '/booking',
  '/night-audit', '/reports', '/category', '/utilities',
  '/reservations', '/occupancy-forecast', '/seed',
] as const;

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  path: '/',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 60 * 60 * 24 * 7,
};

export const isStaff = (role?: string | null) => STAFF_ROLES.some((r) => r === role);

export const isAdminPath = (path?: string | null) => {
  if (!path || !path.startsWith('/') || path.startsWith('//')) return false;
  const pathname = path.split(/[?#]/)[0];
  return ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
};

// Nhân viên chỉ vào route quản trị (kể cả khi `from` là "/"), khách luôn về "/"
export const redirectForRole = (role?: string | null, from?: string | null) =>
  isStaff(role) ? (isAdminPath(from) ? (from as string) : '/admin') : '/';
