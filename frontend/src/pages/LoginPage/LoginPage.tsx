import { getRouteApi, useRouter } from '@tanstack/react-router';
import { LoginBrandPanel } from '@/features/auth/components/LoginBrandPanel';
import { LoginForm } from '@/features/auth/components/LoginForm';
import { safeRedirect } from '@/features/auth/schemas';
import { usePageTitle } from '@/hooks/usePageTitle';

const route = getRouteApi('/login');

export function LoginPage() {
  usePageTitle('Sign in');
  const router = useRouter();
  const { redirect } = route.useSearch();

  const goAfterSignIn = async () => {
    const target = safeRedirect(redirect);
    if (target) await router.navigate({ href: target });
    else await router.navigate({ to: '/' });
  };

  return (
    <main data-console="hq" className="grid min-h-dvh md:grid-cols-2">
      <LoginBrandPanel />
      <section className="grid place-items-center p-4 sm:p-8">
        <LoginForm onSignedIn={() => void goAfterSignIn()} />
      </section>
    </main>
  );
}
