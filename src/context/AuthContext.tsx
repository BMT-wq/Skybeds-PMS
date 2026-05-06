// src/context/AuthContext.tsx
// Context toàn cục quản lý trạng thái đăng nhập phía CLIENT
'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

// ─── Types ───────────────────────────────────────────────────────
interface User {
  id: string;
  email: string;
  fullName: string;
  role: string;
  department?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
}

// ─── Context ─────────────────────────────────────────────────────
const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: async () => ({ success: false }),
  logout: async () => {},
});

// ─── Provider ────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Khôi phục session từ localStorage khi tải trang
  useEffect(() => {
    try {
      const stored = localStorage.getItem('skybeds_user');
      if (stored) {
        setUser(JSON.parse(stored));
      }
    } catch {
      // Session bị lỗi hoặc không tồn tại
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Đăng nhập: gọi API /api/auth/login
   */
  const login = useCallback(async (email: string, password: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (data.success && data.user) {
        setUser(data.user);
        localStorage.setItem('skybeds_user', JSON.stringify(data.user));
        return { success: true };
      }
      return { success: false, error: data.error || 'Đăng nhập thất bại.' };
    } catch {
      return { success: false, error: 'Lỗi kết nối máy chủ.' };
    }
  }, []);

  /**
   * Đăng xuất: xóa session và redirect về login
   */
  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    localStorage.removeItem('skybeds_user');
    router.push('/login');
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook tiện lợi ───────────────────────────────────────────────
export function useAuth() {
  return useContext(AuthContext);
}
