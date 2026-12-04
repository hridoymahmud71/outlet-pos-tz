import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { applyApiError } from '@/lib/forms';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { PasswordField } from '@/components/ui/PasswordField';
import { TextField } from '@/components/ui/TextField';
import { useAppointManager } from '../hooks';
import {
  existingManagerFormSchema,
  newManagerFormSchema,
  type ExistingManagerFormValues,
  type NewManagerFormValues,
} from '../schemas';

interface Props {
  open: boolean;
  outletSlug: string;
  onClose: () => void;
}

type Mode = 'new' | 'existing';

export function AppointManagerDialog({ open, outletSlug, onClose }: Props) {
  return (
    <Modal isOpen={open} title="Appoint a manager" onClose={onClose}>
      {/* Mounted only while open, so the forms start fresh every time. */}
      <AppointForms outletSlug={outletSlug} onClose={onClose} />
    </Modal>
  );
}

function AppointForms({ outletSlug, onClose }: Omit<Props, 'open'>) {
  const [mode, setMode] = useState<Mode>('new');
  return (
    <div className="space-y-3">
      <fieldset className="flex gap-4 text-sm">
        <legend className="sr-only">Manager account</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name="mode" checked={mode === 'new'} onChange={() => setMode('new')} />
          Create a new account
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="mode" checked={mode === 'existing'} onChange={() => setMode('existing')} />
          Use an existing user
        </label>
      </fieldset>
      {mode === 'new' ? (
        <NewManagerForm outletSlug={outletSlug} onClose={onClose} />
      ) : (
        <ExistingManagerForm outletSlug={outletSlug} onClose={onClose} />
      )}
    </div>
  );
}

function Actions({ onClose, pending }: { onClose: () => void; pending: boolean }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Button variant="outline" onClick={onClose}>
        Cancel
      </Button>
      <Button type="submit" loading={pending}>
        Appoint manager
      </Button>
    </div>
  );
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-ui border border-danger p-3 text-sm text-danger">
      {message}
    </p>
  );
}

function NewManagerForm({ outletSlug, onClose }: Omit<Props, 'open'>) {
  const [formError, setFormError] = useState<string | null>(null);
  const appoint = useAppointManager(outletSlug);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<NewManagerFormValues>({
    resolver: zodResolver(newManagerFormSchema),
    defaultValues: { name: '', email: '', username: '', password: '' },
  });

  const submit = handleSubmit((values) =>
    appoint.mutate(
      { new_user: values },
      {
        onSuccess: onClose,
        onError: (error) =>
          setFormError(applyApiError(error, setError, ['name', 'email', 'username', 'password'])),
      }
    )
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <FormError message={formError} />
      <TextField label="Name" error={errors.name?.message} {...register('name')} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Email" type="email" error={errors.email?.message} {...register('email')} />
        <TextField label="Username" error={errors.username?.message} {...register('username')} />
      </div>
      <PasswordField
        label="Password"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <Actions onClose={onClose} pending={appoint.isPending} />
    </form>
  );
}

function ExistingManagerForm({ outletSlug, onClose }: Omit<Props, 'open'>) {
  const [formError, setFormError] = useState<string | null>(null);
  const appoint = useAppointManager(outletSlug);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ExistingManagerFormValues>({
    resolver: zodResolver(existingManagerFormSchema),
    defaultValues: { existing_username: '' },
  });

  const submit = handleSubmit((values) =>
    appoint.mutate(values, {
      onSuccess: onClose,
      onError: (error) => setFormError(applyApiError(error, setError, ['existing_username'])),
    })
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <FormError message={formError} />
      <TextField
        label="Username of an existing outlet user"
        error={errors.existing_username?.message}
        {...register('existing_username')}
      />
      <Actions onClose={onClose} pending={appoint.isPending} />
    </form>
  );
}
