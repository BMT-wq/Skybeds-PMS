import { describe, expect, it } from 'vitest';
import { isAdminPath, isStaff, redirectForRole, STAFF_ROLES } from '@/lib/auth';

describe('phân luồng sau đăng nhập', () => {
  it('mọi role nhân viên đều vào /admin khi không có from hợp lệ', () => {
    for (const role of STAFF_ROLES) {
      expect(isStaff(role)).toBe(true);
      expect(redirectForRole(role, null)).toBe('/admin');
      expect(redirectForRole(role, '/')).toBe('/admin');
    }
  });

  it('nhân viên giữ lại from nếu là route quản trị hợp lệ', () => {
    expect(redirectForRole('Admin', '/admin/users')).toBe('/admin/users');
    expect(redirectForRole('Lễ tân', '/reception?from=home')).toBe('/reception?from=home');
    expect(isAdminPath('/booking/search')).toBe(true);
  });

  it('Guest và role lạ không bao giờ vào khu quản trị', () => {
    expect(redirectForRole('Guest', '/admin')).toBe('/');
    expect(redirectForRole(undefined, '/reports')).toBe('/');
    expect(isAdminPath('//evil.com/admin')).toBe(false);
    expect(redirectForRole('Admin', '//evil.com/admin')).toBe('/admin');
  });
});
