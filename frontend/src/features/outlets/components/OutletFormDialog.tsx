import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { applyApiError } from '@/lib/forms';
import type { Outlet } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { useCreateOutlet, useRenameOutlet } from '../hooks';
import {
  createOutletFormSchema,
  renameOutletFormSchema,
  type CreateOutletFormValues,
  type RenameOutletFormValues,
} from '../schemas';

interface Props {
  open: boolean;
  /** The outlet to rename, or undefined to create a new one. */
  outlet?: Outlet;
  onClose: () => void;
}

export function OutletFormDialog({ open, outlet, onClose }: Props) {
  return (
    <Modal isOpen={open} title={outlet ? `Rename ${outlet.name}` : 'New outlet'} onClose={onClose}>
      {/* Mounted only while open, so the form starts fresh every time. */}
      {outlet ? <RenameForm outlet={outlet} onClose={onClose} /> : <CreateForm onClose={onClose} />}
    </Modal>
  );
}

function FormActions({ onClose, pending, submitLabel }: { onClose: () => void; pending: boolean; submitLabel: string }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Button variant="outline" onClick={onClose}>
        Cancel
      </Button>
      <Button type="submit" loading={pending}>
        {submitLabel}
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

function CreateForm({ onClose }: { onClose: () => void }) {
  const [formError, setFormError] = useState<string | null>(null);
  const create = useCreateOutlet();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateOutletFormValues>({
    resolver: zodResolver(createOutletFormSchema),
    defaultValues: { name: '', code: '', status: 'UPCOMING' },
  });

  const submit = handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: onClose,
      onError: (error) => setFormError(applyApiError(error, setError, ['name', 'code', 'status'])),
    })
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <FormError message={formError} />
      <TextField label="Name" error={errors.name?.message} {...register('name')} />
      <TextField
        label="Receipt code"
        placeholder="GUL"
        error={errors.code?.message}
        {...register('code')}
      />
      <Select label="Starting status" error={errors.status?.message} {...register('status')}>
        <option value="UPCOMING">Upcoming (being set up, no sales yet)</option>
        <option value="ACTIVE">Active (open for business)</option>
      </Select>
      <FormActions onClose={onClose} pending={create.isPending} submitLabel="Create outlet" />
    </form>
  );
}

function RenameForm({ outlet, onClose }: { outlet: Outlet; onClose: () => void }) {
  const [formError, setFormError] = useState<string | null>(null);
  const rename = useRenameOutlet(outlet.slug);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RenameOutletFormValues>({
    resolver: zodResolver(renameOutletFormSchema),
    defaultValues: { name: outlet.name },
  });

  const submit = handleSubmit((values) =>
    rename.mutate(values.name, {
      onSuccess: onClose,
      onError: (error) => setFormError(applyApiError(error, setError, ['name'])),
    })
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <FormError message={formError} />
      <TextField label="Name" error={errors.name?.message} {...register('name')} />
      <FormActions onClose={onClose} pending={rename.isPending} submitLabel="Save name" />
    </form>
  );
}
