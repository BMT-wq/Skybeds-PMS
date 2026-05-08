// src/app/login/page.tsx
// Trang Đăng nhập (Server Component) bọc LoginForm (Client Component) trong Suspense

import { Suspense } from 'react';
import { LoginForm } from '@/page-components/LoginForm';

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#1C252E] flex items-center justify-center text-white">Đang tải...</div>}>
      <LoginForm />
    </Suspense>
  );
}
