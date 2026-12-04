import { useState } from 'react';
import { applyApiError } from '@/lib/forms';
import type { Scope } from '@/lib/scope';
import type { StaffUser } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useSetUserRoles } from '../hooks';
import { RolePicker } from './RolePicker';

interface Props {
  scope: Scope;
  /** The user whose roles are being changed; null while the dialog is closed. */
  user: StaffUser | null;
  onClose: () => void;
}

export function UserRolesDialog({ scope, user, onClose }: Props) {
  return (
    <Modal isOpen={!!user} title={user ? `Roles for ${user.name}` : 'Roles'} onClose={onClose}>
      {user && <RolesForm scope={scope} user={user} onClose={onClose} />}
    </Modal>
  );
}

function RolesForm({ scope, user, onClose }: { scope: Scope; user: StaffUser; onClose: () => void }) {
  const [selected, setSelected] = useState(() => user.roles.map((role) => role.slug));
  const [formError, setFormError] = useState<string | null>(null);
  const save = useSetUserRoles(scope, user.username);

  const submit = () =>
    save.mutate(selected, {
      onSuccess: onClose,
      onError: (error) => setFormError(applyApiError(error, () => undefined, [])),
    });

  return (
    <div className="space-y-3">
      {formError && (
        <p role="alert" className="rounded-ui border border-danger p-3 text-sm text-danger">
          {formError}
        </p>
      )}
      <RolePicker scope={scope} value={selected} onChange={setSelected} />
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={submit} loading={save.isPending}>
          Save roles
        </Button>
      </div>
    </div>
  );
}
