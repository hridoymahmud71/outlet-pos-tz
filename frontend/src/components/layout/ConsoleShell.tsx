import { useEffect, useState } from 'react';
import { Link, Outlet, useParams } from '@tanstack/react-router';
import { ArrowLeft, Menu } from 'lucide-react';
import { useNavItems } from '@/hooks/useNavItems';
import { titleizeSlug } from '@/hooks/useOutletName';
import { useAppSelector } from '@/store/hooks';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Brand } from './Brand';
import { ConnectionBanner } from './ConnectionBanner';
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

  // Dialogs and drawers are drawn straight into <body>, outside this frame, so they would miss the console's
  // colours (green for the store, purple for head office). Putting the name on <body> as well lets them inherit it.
  useEffect(() => {
    document.body.dataset.console = consoleName;
    return () => {
      delete document.body.dataset.console;
    };
  }, [consoleName]);
  const params = useParams({ strict: false });
  const items = useNavItems(navPrefix);

  // A head office person working inside an outlet needs a way back, and a reminder of where they are.
  const user = useAppSelector((state) => state.auth.user);
  const hqPages = useNavItems('/hq/');
  const visiting = consoleName === 'outlet' && !!user && !user.outlet;
  const hqHome = visiting ? hqPages[0]?.to : undefined;
  const outletName = typeof params.outletSlug === 'string' ? titleizeSlug(params.outletSlug) : '';

  const backToHeadOffice = (onNavigate?: () => void) =>
    hqHome ? (
      <>
        <Link to={hqHome as never} className="shell-link" onClick={onNavigate}>
          <ArrowLeft className="size-5 shrink-0" />
          Head office
        </Link>
        <hr className="my-1 border-border" />
      </>
    ) : null;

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
        {visiting && (
          <span className="hidden rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-medium text-accent sm:inline">
            Viewing {outletName} as head office
          </span>
        )}
        <div className="ml-auto">
          <UserMenu />
        </div>
      </header>

      <aside className="shell-sidebar" aria-label="Main menu">
        <nav className="flex flex-col gap-1 p-3">
          {backToHeadOffice()}
          {links()}
        </nav>
      </aside>

      <Drawer open={drawer} onOpenChange={setDrawer} label="Main menu" side="left" className="md:hidden">
        <div className="p-4 pr-14">
          <Brand title={title} />
        </div>
        <nav className="flex flex-col gap-1 px-3 pb-4">
          {backToHeadOffice(() => setDrawer(false))}
          {links(() => setDrawer(false))}
        </nav>
      </Drawer>

      <main className="shell-main">
        <ConnectionBanner />
        <Outlet />
      </main>
    </div>
  );
}
