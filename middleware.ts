// middleware.ts – Next.js Middleware (chạy trước mọi request)
// Guest portal công khai; route quản trị yêu cầu cookie session nhân viên.

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Trang công khai của khách + auth
const PUBLIC_PATHS = ['/', '/rooms', '/book', '/my-booking', '/login', '/register', '/api/auth'];

const isPublic = (pathname: string) =>
  PUBLIC_PATHS.some((p) => pathname === p || (p !== '/' && pathname.startsWith(`${p}/`)));

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Bỏ qua tài nguyên tĩnh
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/images')
  ) {
    return NextResponse.next();
  }

  if (isPublic(pathname)) {
    return NextResponse.next();
  }

  // Chỉ route quản trị mới cần session nhân viên
  const session = request.cookies.get('skybeds_session');

  if (!session) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
