// POST /api/auth/register – Đăng ký khách: role/status do server ép cứng, client không tự gán được
import { NextResponse } from 'next/server';
import { hash } from 'bcryptjs';
import { addDoc, collection, getDocs, query, Timestamp, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  let body: { fullName?: unknown; email?: unknown; phone?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ.' }, { status: 400 });
  }

  const fullName = String(body?.fullName ?? '').trim();
  const email = String(body?.email ?? '').trim().toLowerCase();
  const phone = String(body?.phone ?? '').trim();
  const password = String(body?.password ?? '');

  if (!fullName) return NextResponse.json({ error: 'Vui lòng nhập họ tên.' }, { status: 400 });
  if (!/\S+@\S+\.\S+/.test(email)) return NextResponse.json({ error: 'Email không hợp lệ.' }, { status: 400 });
  if (!phone) return NextResponse.json({ error: 'Vui lòng nhập số điện thoại.' }, { status: 400 });
  if (password.length < 6) return NextResponse.json({ error: 'Mật khẩu tối thiểu 6 ký tự.' }, { status: 400 });

  try {
    const existed = await getDocs(query(collection(db, 'users'), where('email', '==', email)));
    if (!existed.empty) {
      return NextResponse.json({ error: 'Email này đã được đăng ký.' }, { status: 409 });
    }
    // shortcut: route vẫn dùng web SDK (định danh unauthenticated như browser) nên Firestore rules
    // chưa phân biệt được server/browser; nâng cấp khi chuyển sang firebase-admin + service account.
    await addDoc(collection(db, 'users'), {
      fullName,
      email,
      phone,
      password: await hash(password, 10),
      role: 'Guest',
      status: 'Hoạt động',
      createdAt: Timestamp.now(),
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'Không thể tạo tài khoản. Vui lòng thử lại.' }, { status: 500 });
  }
}
