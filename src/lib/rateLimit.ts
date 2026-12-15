// Giới hạn số lần thử mỗi phút theo IP cho các endpoint auth công khai.
// shortcut: đếm in-memory theo từng instance serverless (mỗi instance một bộ đếm, restart là mất);
// nâng cấp khi cần chính xác toàn cục: dùng rate limiter của Vercel/Firebase hoặc Upstash Redis.
const WINDOW_MS = 60_000;
const hits = new Map<string, { count: number; reset: number }>();

export const clientIp = (request: Request) =>
  request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';

export function rateLimited(key: string, limit: number): boolean {
  const now = Date.now();
  if (hits.size > 1000) {
    for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  }
  const current = hits.get(key);
  if (!current || current.reset <= now) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS });
    return false;
  }
  current.count += 1;
  return current.count > limit;
}
