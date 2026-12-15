// src/app/register/page.tsx – Giữ URL cũ, dùng chung giao diện tại /login
import { redirect } from 'next/navigation';

export default function RegisterPage() {
  redirect('/login?tab=register');
}
