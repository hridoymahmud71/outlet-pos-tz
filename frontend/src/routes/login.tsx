import { useState } from 'react';
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BarChart3, Boxes, ShoppingBag, Store } from 'lucide-react';
import { z } from 'zod';
import { api } from '@/lib/api';
import { fieldErrors, toApiError } from '@/lib/errors';
import { homeRedirect } from '@/lib/guards';
import { store } from '@/store';
import { setSession } from '@/store/authSlice';
import { useAppDispatch } from '@/store/hooks';
import type { ApiSuccess, LoginResult } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { PasswordField } from '@/components/ui/PasswordField';
import { TextField } from '@/components/ui/TextField';

const searchSchema = z.object({ redirect: z.string().optional() });

const formSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or username'),
  password: z.string().min(1, 'Enter your password'),
});
type FormValues = z.infer<typeof formSchema>;

/** Only same-site paths: never follow a redirect to another origin. */
const safePath = (value?: string) => (value && value.startsWith('/') && !value.startsWith('//') ? value : undefined);

export const Route = createFileRoute('/login')({
  validateSearch: (search) => searchSchema.parse(search),
  beforeLoad: () => {
    if (store.getState().auth.token) throw homeRedirect();
  },
  component: LoginPage,
});

function LoginPage() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { redirect } = Route.useSearch();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(formSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const res = await api.post<ApiSuccess<LoginResult>>('/auth/login', values);
      dispatch(setSession(res.data.data));
      const target = safePath(redirect);
      if (target) await router.navigate({ href: target });
      else await router.navigate({ to: '/' });
    } catch (error) {
      const apiError = toApiError(error);
      const mapped = fieldErrors(apiError.errors, ['identifier', 'password']);
      const names = Object.keys(mapped) as (keyof FormValues)[];
      names.forEach((name) => setError(name, { message: mapped[name] }));
      if (names.length === 0) setFormError(apiError.message);
    }
  });

  return (
    <main data-console="hq" className="grid min-h-dvh md:grid-cols-2">
      <section className="login-brand">
        <div className="relative z-10 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-white/15 backdrop-blur">
            <Store className="size-6" />
          </span>
          <span className="text-xl font-semibold tracking-tight">OutletPOS</span>
        </div>
        <div className="relative z-10 max-w-md">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight md:text-4xl">
            Every outlet, one calm place to run it from.
          </h1>
          <ul className="mt-6 space-y-3 text-white/85">
            {[
              { icon: ShoppingBag, text: 'Fast checkout at every till' },
              { icon: Boxes, text: 'Stock that never goes below zero' },
              { icon: BarChart3, text: 'Live revenue and top sellers for HQ' },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <Icon className="size-5 shrink-0" />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative z-10 text-sm text-white/60">Clothing retail point of sale</p>
      </section>

      <section className="grid place-items-center p-4 sm:p-8">
        <form onSubmit={onSubmit} noValidate className="w-full max-w-sm space-y-5">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Welcome back</h2>
            <p className="mt-1 text-sm text-muted">Sign in to your OutletPOS account</p>
          </div>
          {formError && (
            <p role="alert" className="rounded-ui border border-danger bg-danger/10 p-3 text-sm text-danger">
              {formError}
            </p>
          )}
          <TextField
            label="Email or username"
            autoComplete="username"
            autoFocus
            error={errors.identifier?.message}
            {...register('identifier')}
          />
          <PasswordField
            label="Password"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register('password')}
          />
          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            Sign in
          </Button>
        </form>
      </section>
    </main>
  );
}
