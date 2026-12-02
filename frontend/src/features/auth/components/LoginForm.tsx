import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { applyApiError } from '@/lib/forms';
import { Button } from '@/components/ui/Button';
import { PasswordField } from '@/components/ui/PasswordField';
import { TextField } from '@/components/ui/TextField';
import { useLogin } from '../hooks';
import { loginFormSchema, type LoginFormValues } from '../schemas';
import { DemoAccounts } from './DemoAccounts';

interface Props {
  /** Called after a successful sign-in. */
  onSignedIn: () => void;
}

export function LoginForm({ onSignedIn }: Props) {
  const [formError, setFormError] = useState<string | null>(null);
  const login = useLogin();
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginFormSchema) });

  const submit = handleSubmit((values) => {
    setFormError(null);
    login.mutate(values, {
      onSuccess: onSignedIn,
      onError: (error) => setFormError(applyApiError(error, setError, ['identifier', 'password'])),
    });
  });

  const fillDemo = (username: string, password: string) => {
    setFormError(null);
    setValue('identifier', username, { shouldValidate: true });
    setValue('password', password, { shouldValidate: true });
  };

  return (
    <div className="w-full max-w-sm space-y-5">
      <form onSubmit={submit} noValidate className="space-y-5">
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
        <Button type="submit" size="lg" className="w-full" loading={login.isPending}>
          Sign in
        </Button>
      </form>
      <DemoAccounts onPick={fillDemo} />
    </div>
  );
}
