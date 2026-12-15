// src/app/login/page.tsx – Một giao diện auth duy nhất, đổi mode qua ?tab=
import { AuthModal } from '@/components/guest/AuthModal';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; from?: string }>;
}) {
  const { tab, from } = await searchParams;
  return <AuthModal open page defaultTab={tab === 'register' ? 'register' : 'login'} from={from} />;
}
