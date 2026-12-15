// src/app/(guest)/template.tsx
// Hiệu ứng vào trang cho mọi trang khách; CSS tự tắt khi prefers-reduced-motion.
export default function GuestTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-fade-up">{children}</div>;
}
