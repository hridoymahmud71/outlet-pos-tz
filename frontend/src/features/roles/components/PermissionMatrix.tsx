import type { PermissionInfo } from '@/types/api';

interface Props {
  permissions: PermissionInfo[];
  value: string[];
  onChange: (next: string[]) => void;
  /** Read-only, for system roles. */
  disabled?: boolean;
  /**
   * The permissions the person editing may hand out (a manager can only grant what they hold). Others stay
   * visible but cannot be ticked. Undefined means no limit.
   */
  allowed?: string[];
}

const GROUPS = [
  { scope: 'HQ', title: 'Head office' },
  { scope: 'OUTLET', title: 'Outlet' },
] as const;

/** The permission catalog as checkboxes, grouped by where each permission applies. Presentational. */
export function PermissionMatrix({ permissions, value, onChange, disabled, allowed }: Props) {
  const notHeld = (code: string) => !!allowed && !allowed.includes(code) && !value.includes(code);
  const toggle = (code: string) =>
    onChange(value.includes(code) ? value.filter((held) => held !== code) : [...value, code]);

  return (
    <div className="space-y-4">
      {GROUPS.map(({ scope, title }) => {
        const group = permissions.filter((permission) => permission.scope === scope);
        if (group.length === 0) return null;
        return (
          <fieldset key={scope}>
            <legend className="field-label">{title}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {group.map((permission) => (
                <label
                  key={permission.code}
                  className="flex items-start gap-2 text-sm has-[:disabled]:opacity-60"
                  title={notHeld(permission.code) ? 'You do not hold this permission, so you cannot give it' : undefined}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={value.includes(permission.code)}
                    disabled={disabled || notHeld(permission.code)}
                    onChange={() => toggle(permission.code)}
                  />
                  <span>
                    <code className="text-xs">{permission.code}</code>
                    <span className="block text-xs text-muted">{permission.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
