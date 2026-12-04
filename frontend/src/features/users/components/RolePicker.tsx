import { useRoles } from '@/features/roles/hooks';
import type { Scope } from '@/lib/scope';

interface Props {
  scope: Scope;
  value: string[];
  onChange: (next: string[]) => void;
}

/**
 * Checkboxes for the roles of the scope. In an outlet the system role (Outlet Manager) is shown but cannot be
 * ticked: head office appoints managers. Presentational apart from reading the role list.
 */
export function RolePicker({ scope, value, onChange }: Props) {
  const roles = useRoles(scope);

  const toggle = (slug: string) =>
    onChange(value.includes(slug) ? value.filter((held) => held !== slug) : [...value, slug]);

  return (
    <fieldset>
      <legend className="field-label">Roles</legend>
      {roles.isPending && <p className="text-sm text-muted">Loading roles…</p>}
      {roles.isError && (
        <p className="text-sm text-muted">The role list is not available to your account, so roles cannot be changed here.</p>
      )}
      {roles.isSuccess && roles.data.length === 0 && <p className="text-sm text-muted">There are no roles yet.</p>}
      {roles.isSuccess && (
        <div className="grid gap-2 sm:grid-cols-2">
          {roles.data.map((role) => (
            <label key={role.slug} className="flex items-center gap-2 text-sm has-[:disabled]:opacity-60">
              <input
                type="checkbox"
                checked={value.includes(role.slug)}
                disabled={scope.kind === 'outlet' && role.is_system}
                onChange={() => toggle(role.slug)}
              />
              {role.name}
              {scope.kind === 'outlet' && role.is_system && <span className="text-xs text-muted">(set by head office)</span>}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
