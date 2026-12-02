import { useState, type ReactNode } from 'react';
import { Link, Outlet, useNavigate, useParams, useRouter } from '@tanstack/react-router';
import { Check, ChevronDown, LogOut, Menu, Monitor, Moon, Store, Sun } from 'lucide-react';
import { api } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import { useAppDispatch, useAppSelector, useCan } from '@/store/hooks';
import { logout } from '@/store/authSlice';
import { setTheme, type ThemeMode } from '@/store/uiSlice';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/DropdownMenu';
import { Avatar } from './Avatar';

interface Props {
  console: 'hq' | 'outlet';
  title: string;
}

const THEMES: { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
  { mode: 'system', label: 'System', icon: Monitor },
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'dark', label: 'Dark', icon: Moon },
];

/** Sidebar entries come from the routes: any route with staticData.nav under this console. */
function useNavItems(prefix: string) {
  const router = useRouter();
  const can = useCan();
  return Object.values(router.routesByPath)
    .filter((route) => route.fullPath.startsWith(prefix) && route.options.staticData?.nav)
    .filter((route) => can(route.options.staticData?.permission))
    .sort((a, b) => (a.options.staticData!.nav!.order ?? 99) - (b.options.staticData!.nav!.order ?? 99))
    .map((route) => ({
      to: route.fullPath,
      label: route.options.staticData!.nav!.label,
      icon: route.options.staticData!.nav!.icon,
    }));
}

function Brand({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <Store className="size-5" />
      </span>
      <span className="truncate text-base font-semibold tracking-tight">{title}</span>
    </div>
  );
}

function UserMenu({ onSignOut }: { onSignOut: () => void }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const theme = useAppSelector((state) => state.ui.theme);
  if (!user) return null;
  return (
    <DropdownMenu
      triggerLabel="Account menu"
      triggerClassName="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-surface-2"
      trigger={
        <>
          <Avatar name={user.name} />
          <span className="hidden max-w-32 truncate text-sm font-medium sm:inline">{user.name}</span>
          <ChevronDown className="size-4 text-muted" />
        </>
      }
    >
      <div className="px-3 py-2">
        <p className="truncate font-medium">{user.name}</p>
        <p className="truncate text-xs text-muted">{user.email}</p>
        {user.outlet && <p className="mt-1 truncate text-xs text-muted">{user.outlet.name}</p>}
      </div>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Appearance</DropdownMenuLabel>
      {THEMES.map(({ mode, label, icon: Icon }) => (
        <DropdownMenuItem key={mode} active={theme === mode} onSelect={() => dispatch(setTheme(mode))}>
          <Icon className="size-4 text-muted" />
          <span className="flex-1">{label}</span>
          {theme === mode && <Check className="size-4 text-primary" />}
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem destructive onSelect={onSignOut}>
        <LogOut className="size-4" />
        Sign out
      </DropdownMenuItem>
    </DropdownMenu>
  );
}

export function ConsoleShell({ console: consoleName, title }: Props) {
  const [drawer, setDrawer] = useState(false);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const params = useParams({ strict: false });
  const prefix = consoleName === 'hq' ? '/hq/' : '/outlet/$outletSlug/';
  const items = useNavItems(prefix);

  const signOut = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // The token may already be invalid; signing out locally is still right.
    }
    dispatch(logout());
    queryClient.clear();
    await navigate({ to: '/login', search: {} });
  };

  const links = (onNavigate?: () => void): ReactNode =>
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
          <UserMenu onSignOut={signOut} />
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
