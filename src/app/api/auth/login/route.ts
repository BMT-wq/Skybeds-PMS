// POST /api/auth/login – Đăng nhập bằng Firestore, trả JWT trong HttpOnly cookie
import { NextResponse } from 'next/server';
import { compare, hash } from 'bcryptjs';
import { collection, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { redirectForRole, SESSION_COOKIE, sessionCookieOptions } from '@/lib/auth';
import { signSession } from '@/lib/jwt';
import { clientIp, rateLimited } from '@/lib/rateLimit';

export const runtime = 'nodejs';

interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  department?: string;
  phone?: string;
}

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ.' }, { status: 400 });
  }

  const email = String(body?.email ?? '').trim().toLowerCase();
  const password = String(body?.password ?? '');
  if (!email || !password) {
    return NextResponse.json({ error: 'Vui lòng nhập email và mật khẩu.' }, { status: 400 });
  }
  if (rateLimited(`login:${clientIp(request)}`, 10)) {
    return NextResponse.json({ error: 'Quá nhiều lần thử. Vui lòng thử lại sau.' }, { status: 429 });
  }

  try {
    const snapshot = await getDocs(query(collection(db, 'users'), where('email', '==', email)));
    const userDoc = snapshot.docs[0];
    let user: AuthUser;

    if (!userDoc) {
      // Tài khoản demo chỉ dùng khi DB chưa có user này
      if (email !== 'admin@skybeds.com' || password !== 'admin123') {
        return NextResponse.json({ error: 'Email hoặc mật khẩu không chính xác.' }, { status: 401 });
      }
      user = { id: 'ADMIN_001', email, fullName: 'Super Admin', role: 'Admin' };
    } else {
      const data = userDoc.data();
      if (data.status === 'Tạm khóa' || data.status === 'Không hoạt động') {
        return NextResponse.json({ error: 'Tài khoản của bạn đã bị khóa.' }, { status: 403 });
      }

      const stored = data.password;
      const isHashed = typeof stored === 'string' && /^\$2[aby]\$/.test(stored);
      const matched = isHashed ? await compare(password, stored) : stored === password;
      if (!matched) {
        return NextResponse.json({ error: 'Mật khẩu không chính xác.' }, { status: 401 });
      }

      user = {
        id: userDoc.id,
        email: data.email || email,
        fullName: data.fullName || '',
        role: data.role || 'Guest',
        department: data.department,
        phone: data.phone,
      };

      // Nâng cấp mật khẩu plaintext cũ lên bcrypt sau khi đăng nhập thành công
      if (!isHashed) {
        try {
          await updateDoc(userDoc.ref, { password: await hash(password, 10) });
        } catch (error) {
          // shortcut: rule Firestore chặn ghi thì vẫn cho đăng nhập, sẽ thử lại lần sau
          console.warn('Không thể cập nhật mật khẩu đã băm:', error);
        }
      }
    }

    const token = await signSession({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });

    const response = NextResponse.json({ user, redirectTo: redirectForRole(user.role) });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
    return response;
  } catch (error) {
    console.error('Login error:', error);
    // Chỉ báo thiếu JWT_SECRET khi đúng lỗi đó ném ra, tránh che lỗi Firestore ở phía trước
    const misconfigured = error instanceof Error && error.message.includes('JWT_SECRET');
    return NextResponse.json(
      { error: misconfigured ? 'Máy chủ chưa được cấu hình JWT_SECRET.' : 'Lỗi kết nối máy chủ. Vui lòng thử lại.' },
      { status: 500 },
    );
  }
}
