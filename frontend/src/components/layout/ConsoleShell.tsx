import { useState } from 'react';
import { Link, Outlet, useParams } from '@tanstack/react-router';
import { Menu } from 'lucide-react';
import { useNavItems } from '@/hooks/useNavItems';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Brand } from './Brand';
import { UserMenu } from './UserMenu';

interface Props {
  console: 'hq' | 'outlet';
  title: string;
  /** Route prefix whose pages make up the sidebar. */
  navPrefix: string;
}

/** The frame around every console page: top bar, sidebar (a drawer on phones) and the page outlet. */
export function ConsoleShell({ console: consoleName, title, navPrefix }: Props) {
  const [drawer, setDrawer] = useState(false);
  const params = useParams({ strict: false });
  const items = useNavItems(navPrefix);

  const links = (onNavigate?: () => void) =>
    items.map(({ to, label, icon: Icon }) => (
      <Link
        key={to}
        to={to as never}
        params={params as never}
        className="shell-link"
        activeProps={{ className: 'shell-link shell-link-active' }}
        onClick={onNavigate}
      >
        {Icon && <Icon className="size-5 shrink-0" />}
        {label}
      </Link>
    ));

  return (
    <div data-console={consoleName} className="min-h-dvh bg-background text-foreground">
      <header className="shell-header">
        <Button
          variant="ghost"
          size="sm"
          className="md:hidden"
          aria-label="Open menu"
          iconLeft={<Menu className="size-5" />}
          onClick={() => setDrawer(true)}
        />
        <Brand title={title} />
        <div className="ml-auto">
          <UserMenu />
        </div>
      </header>

      <aside className="shell-sidebar" aria-label="Main menu">
        <nav className="flex flex-col gap-1 p-3">{links()}</nav>
      </aside>

      <Drawer open={drawer} onOpenChange={setDrawer} label="Main menu" side="left" className="md:hidden">
        <div className="p-4 pr-14">
          <Brand title={title} />
        </div>
        <nav className="flex flex-col gap-1 px-3 pb-4">{links(() => setDrawer(false))}</nav>
      </Drawer>

      <main className="shell-main">
        <Outlet />
      </main>
    </div>
  );
}
