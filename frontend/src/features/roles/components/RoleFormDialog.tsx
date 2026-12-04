import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { applyApiError } from '@/lib/forms';
import type { Scope } from '@/lib/scope';
import { useAppSelector } from '@/store/hooks';
import type { Role } from '@/types/api';
import { ErrorState, LoadingState } from '@/components/common/PageStates';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TextField } from '@/components/ui/TextField';
import { useCreateRole, usePermissions, useUpdateRole } from '../hooks';
import { roleFormSchema, type RoleFormValues } from '../schemas';
import { PermissionMatrix } from './PermissionMatrix';

interface Props {
  scope: Scope;
  open: boolean;
  /** The role to edit (or view, when it is a system role); undefined to create a new one. */
  role?: Role;
  onClose: () => void;
}

export function RoleFormDialog({ scope, open, role, onClose }: Props) {
  const title = !role ? 'New role' : role.is_system ? role.name : `Edit ${role.name}`;
  return (
    <Modal isOpen={open} title={title} onClose={onClose}>
      {/* Mounted only while open, so the form starts fresh every time. */}
      <RoleForm scope={scope} role={role} onClose={onClose} />
    </Modal>
  );
}

function RoleForm({ scope, role, onClose }: Pick<Props, 'scope' | 'role' | 'onClose'>) {
  const permissions = usePermissions(scope);
  if (permissions.isPending) return <LoadingState label="Loading permissions" />;
  if (permissions.isError) return <ErrorState error={permissions.error} onRetry={() => void permissions.refetch()} />;
  return <RoleFormBody scope={scope} role={role} catalog={permissions.data} onClose={onClose} />;
}

function RoleFormBody({
  scope,
  role,
  catalog,
  onClose,
}: Pick<Props, 'scope' | 'role' | 'onClose'> & { catalog: NonNullable<ReturnType<typeof usePermissions>['data']> }) {
  const readOnly = !!role?.is_system;
  const [formError, setFormError] = useState<string | null>(null);
  const create = useCreateRole(scope);
  const update = useUpdateRole(scope, role?.slug ?? '');
  // An outlet manager can only hand out the permissions they hold; head office is not limited.
  const held = useAppSelector((state) => state.auth.permissions);
  const allowed = scope.kind === 'outlet' ? held : undefined;
  const saving = create.isPending || update.isPending;

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RoleFormValues>({
    resolver: zodResolver(roleFormSchema),
    defaultValues: { name: role?.name ?? '', permissions: role?.permissions ?? [] },
  });

  const submit = handleSubmit((values) => {
    const callbacks = {
      onSuccess: onClose,
      onError: (error: unknown) => setFormError(applyApiError(error, setError, ['name', 'permissions'])),
    };
    if (role) update.mutate(values, callbacks);
    else create.mutate(values, callbacks);
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {readOnly && (
        <p className="rounded-ui border border-border p-3 text-sm text-muted">
          This is a system role. It cannot be changed or deleted.
        </p>
      )}
      {formError && (
        <p role="alert" className="rounded-ui border border-danger p-3 text-sm text-danger">
          {formError}
        </p>
      )}
      <TextField label="Name" disabled={readOnly} error={errors.name?.message} {...register('name')} />
      <Controller
        control={control}
        name="permissions"
        render={({ field }) => (
          <div>
            <PermissionMatrix
              permissions={catalog}
              value={field.value}
              onChange={field.onChange}
              disabled={readOnly}
              allowed={allowed}
            />
            {errors.permissions && (
              <p role="alert" className="field-error">
                {errors.permissions.message}
              </p>
            )}
          </div>
        )}
      />
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          {readOnly ? 'Close' : 'Cancel'}
        </Button>
        {!readOnly && (
          <Button type="submit" loading={saving}>
            {role ? 'Save changes' : 'Create role'}
          </Button>
        )}
      </div>
    </form>
  );
}
