import { useHqRoles } from '@/features/roles/hooks';

interface Props {
  value: string[];
  onChange: (next: string[]) => void;
}

/** Checkboxes for the HQ roles. Presentational apart from reading the role list. */
export function RolePicker({ value, onChange }: Props) {
  const roles = useHqRoles();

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
            <label key={role.slug} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={value.includes(role.slug)} onChange={() => toggle(role.slug)} />
              {role.name}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
