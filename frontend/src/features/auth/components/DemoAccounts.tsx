import { Copy } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/Button';
import { DEMO_ACCOUNTS, demoPassword, type DemoAccount } from '../demo';

interface Props {
  /** Fills the login form with the chosen account. */
  onPick: (username: string, password: string) => void;
}

const copy = async (text: string, what: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error('Could not copy. Select the text instead.');
  }
};

/** Demo only: lists the seeded accounts so a reviewer can fill or copy their credentials. */
export function DemoAccounts({ onPick }: Props) {
  const password = demoPassword;
  if (!password) return null;
  return (
    <section aria-label="Demo accounts" className="card space-y-3 p-4">
      <div>
        <h3 className="text-sm font-semibold">Demo accounts</h3>
        <p className="text-xs text-muted">Pick one to fill the form, or copy the details.</p>
      </div>
      <ul className="space-y-2">
        {DEMO_ACCOUNTS.map((account) => (
          <DemoAccountRow key={account.username} account={account} onPick={(username) => onPick(username, password)} />
        ))}
      </ul>
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span>
          Password: <code className="text-foreground">{password}</code>
        </span>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Copy password"
          iconLeft={<Copy className="size-4" />}
          onClick={() => void copy(password, 'Password')}
        />
      </div>
    </section>
  );
}

function DemoAccountRow({ account, onPick }: { account: DemoAccount; onPick: (username: string) => void }) {
  return (
    <li className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{account.label}</p>
        <p className="truncate text-xs text-muted">{account.username}</p>
      </div>
      <div className="flex shrink-0 gap-1">
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Copy username for ${account.label}`}
          iconLeft={<Copy className="size-4" />}
          onClick={() => void copy(account.username, 'Username')}
        />
        <Button variant="outline" size="sm" onClick={() => onPick(account.username)}>
          Use
        </Button>
      </div>
    </li>
  );
}
