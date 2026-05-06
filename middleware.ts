// middleware.ts – Next.js Middleware (chạy trước mọi request)
// Bảo vệ toàn bộ ứng dụng: chưa đăng nhập → redirect về /login

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Các đường dẫn công khai (không cần đăng nhập)
const PUBLIC_PATHS = ['/login', '/register', '/api/auth/login', '/api/auth/logout'];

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

  // Cho phép các đường dẫn công khai
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Kiểm tra cookie session
  const session = request.cookies.get('skybeds_session');

  if (!session) {
    // Chưa đăng nhập → redirect về login, giữ lại URL hiện tại để redirect sau khi đăng nhập
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
