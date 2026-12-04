import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { applyApiError } from '@/lib/forms';
import type { Scope } from '@/lib/scope';
import { useAppSelector } from '@/store/hooks';
import type { StaffUser } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { PasswordField } from '@/components/ui/PasswordField';
import { TextField } from '@/components/ui/TextField';
import { useCreateUser, useUpdateUser } from '../hooks';
import {
  createUserFormSchema,
  editUserFormSchema,
  type CreateUserFormValues,
  type EditUserFormValues,
} from '../schemas';
import { RolePicker } from './RolePicker';

interface Props {
  scope: Scope;
  open: boolean;
  /** The user to edit, or undefined to create a new one. */
  user?: StaffUser;
  onClose: () => void;
}

export function UserFormDialog({ scope, open, user, onClose }: Props) {
  return (
    <Modal isOpen={open} title={user ? `Edit ${user.name}` : scope.kind === 'hq' ? 'New HQ user' : 'New staff member'} onClose={onClose}>
      {/* Mounted only while open, so the form starts fresh every time. */}
      {user ? <EditUserForm scope={scope} user={user} onClose={onClose} /> : <CreateUserForm scope={scope} onClose={onClose} />}
    </Modal>
  );
}

const FormError = ({ message }: { message: string | null }) =>
  message ? (
    <p role="alert" className="rounded-ui border border-danger p-3 text-sm text-danger">
      {message}
    </p>
  ) : null;

const Actions = ({ onClose, pending, label }: { onClose: () => void; pending: boolean; label: string }) => (
  <div className="flex justify-end gap-2 pt-2">
    <Button variant="outline" onClick={onClose}>
      Cancel
    </Button>
    <Button type="submit" loading={pending}>
      {label}
    </Button>
  </div>
);

function CreateUserForm({ scope, onClose }: Pick<Props, 'scope' | 'onClose'>) {
  const [formError, setFormError] = useState<string | null>(null);
  const create = useCreateUser(scope);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserFormSchema),
    defaultValues: { name: '', email: '', username: '', password: '', role_slugs: [] },
  });

  const submit = handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: onClose,
      onError: (error) =>
        setFormError(applyApiError(error, setError, ['name', 'email', 'username', 'password', 'role_slugs'])),
    })
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <FormError message={formError} />
      <TextField label="Name" error={errors.name?.message} {...register('name')} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Username" autoComplete="off" error={errors.username?.message} {...register('username')} />
        <TextField label="Email" type="email" error={errors.email?.message} {...register('email')} />
      </div>
      <PasswordField
        label="Password"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <Controller
        control={control}
        name="role_slugs"
        render={({ field }) => <RolePicker scope={scope} value={field.value} onChange={field.onChange} />}
      />
      <Actions onClose={onClose} pending={create.isPending} label="Create user" />
    </form>
  );
}

function EditUserForm({ scope, user, onClose }: { scope: Scope; user: StaffUser; onClose: () => void }) {
  const [formError, setFormError] = useState<string | null>(null);
  const update = useUpdateUser(scope, user.username);
  // Nobody can lock themselves out: the server refuses it, so the switch is off for your own account.
  const isMe = useAppSelector((state) => state.auth.user?.username) === user.username;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<EditUserFormValues>({
    resolver: zodResolver(editUserFormSchema),
    defaultValues: { name: user.name, email: user.email, password: '', is_active: user.is_active },
  });

  const submit = handleSubmit((values) =>
    update.mutate(
      {
        name: values.name,
        email: values.email,
        is_active: values.is_active,
        // Empty means "keep the current password", so it is not sent.
        ...(values.password ? { password: values.password } : {}),
      },
      {
        onSuccess: onClose,
        onError: (error) => setFormError(applyApiError(error, setError, ['name', 'email', 'password', 'is_active'])),
      }
    )
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <FormError message={formError} />
      <TextField label="Name" error={errors.name?.message} {...register('name')} />
      <TextField label="Email" type="email" error={errors.email?.message} {...register('email')} />
      <PasswordField
        label="New password (leave empty to keep the current one)"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <label className="flex items-center gap-2 text-sm has-[:disabled]:opacity-60">
        <input type="checkbox" disabled={isMe} {...register('is_active')} />
        Active (can sign in)
      </label>
      {isMe && <p className="-mt-2 text-xs text-muted">You cannot deactivate your own account.</p>}
      <Actions onClose={onClose} pending={update.isPending} label="Save changes" />
    </form>
  );
}
