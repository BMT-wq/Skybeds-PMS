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
   * Đăng nhập: truy vấn trực tiếp vào Firebase collection 'users'
   */
  const login = useCallback(async (email: string, password: string) => {
    try {
      // Import Firebase tools internally or use the db already available
      const { collection, query, where, getDocs } = await import('firebase/firestore');
      const { db } = await import('@/lib/firebase');

      const q = query(collection(db, 'users'), where('email', '==', email));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        // Fallback for hardcoded admin demo
        if (email === 'admin@skybeds.com' && password === 'admin123') {
          const defaultAdmin: User = { id: 'ADMIN_001', email, fullName: 'Super Admin', role: 'Admin' };
          setUser(defaultAdmin);
          localStorage.setItem('skybeds_user', JSON.stringify(defaultAdmin));
          return { success: true };
        }
        return { success: false, error: 'Email không tồn tại trong hệ thống.' };
      }

      // Check user document
      const userDoc = querySnapshot.docs[0];
      const userData = userDoc.data();

      if (userData.status === 'Tạm khóa' || userData.status === 'Không hoạt động') {
        return { success: false, error: 'Tài khoản của bạn đã bị khóa.' };
      }

      if (userData.password !== password) {
        return { success: false, error: 'Mật khẩu không chính xác.' };
      }

      // Success
      const loggedInUser: User = {
        id: userDoc.id,
        email: userData.email,
        fullName: userData.fullName,
        role: userData.role,
        department: userData.department
      };

      setUser(loggedInUser);
      localStorage.setItem('skybeds_user', JSON.stringify(loggedInUser));
      return { success: true };
      
    } catch (err) {
      console.error("Login error:", err);
      return { success: false, error: 'Lỗi kết nối Firebase.' };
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
