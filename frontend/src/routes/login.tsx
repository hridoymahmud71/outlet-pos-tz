import { createFileRoute } from '@tanstack/react-router';
import { loginSearchSchema } from '@/features/auth/schemas';
import { homeRedirect } from '@/lib/guards';
import { store } from '@/store';
import { LoginPage } from '@/pages/LoginPage/LoginPage';

export const Route = createFileRoute('/login')({
  validateSearch: (search) => loginSearchSchema.parse(search),
  beforeLoad: () => {
    if (store.getState().auth.token) throw homeRedirect();
  },
  component: LoginPage,
});
