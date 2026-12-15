// middleware.ts – Bảo vệ route quản trị bằng JWT verify (Edge Runtime)
import { NextResponse, type NextRequest } from 'next/server';
import { isStaff, SESSION_COOKIE } from '@/lib/auth';
import { verifySession } from '@/lib/jwt';

const PUBLIC_PATHS = ['/', '/rooms', '/book', '/my-booking', '/login', '/register', '/api/auth'];

const isPublic = (pathname: string) =>
  PUBLIC_PATHS.some((p) => pathname === p || (p !== '/' && pathname.startsWith(`${p}/`)));

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/_next') || pathname.startsWith('/favicon') || pathname.startsWith('/images')) {
    return NextResponse.next();
  }

  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
  const staff = isStaff(session?.role);

  // Nhân viên đã đăng nhập thì không cần thấy lại trang login
  if (pathname === '/login') {
    if (staff) return NextResponse.redirect(new URL('/admin', request.url));
    return NextResponse.next();
  }

  if (isPublic(pathname)) return NextResponse.next();

  if (!staff) {
    // Có JWT nhưng là Guest: không cho vào khu quản trị
    if (session) return NextResponse.redirect(new URL('/', request.url));
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
