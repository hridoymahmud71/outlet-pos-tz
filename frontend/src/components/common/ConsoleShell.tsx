import { useState } from 'react';
import { Link, Outlet, useNavigate, useParams, useRouter } from '@tanstack/react-router';
import { LogOut, Menu, Monitor, Moon, Sun, X } from 'lucide-react';
import { api } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import { cn } from '@/lib/cn';
import { useAppDispatch, useAppSelector, useCan } from '@/store/hooks';
import { logout } from '@/store/authSlice';
import { setTheme, type ThemeMode } from '@/store/uiSlice';
import { Button } from '@/components/ui/Button';

interface Props {
  console: 'hq' | 'outlet';
  title: string;
}

const NEXT_THEME: Record<ThemeMode, ThemeMode> = { system: 'light', light: 'dark', dark: 'system' };
const THEME_ICON = { system: Monitor, light: Sun, dark: Moon };

/** Sidebar entries come from the routes: any route with staticData.nav under this console. */
function useNavItems(prefix: string) {
  const router = useRouter();
  const can = useCan();
  return Object.values(router.routesByPath)
    .filter((route) => route.fullPath.startsWith(prefix) && route.options.staticData?.nav)
    .filter((route) => can(route.options.staticData?.permission))
    .sort((a, b) => (a.options.staticData!.nav!.order ?? 99) - (b.options.staticData!.nav!.order ?? 99))
    .map((route) => ({ to: route.fullPath, label: route.options.staticData!.nav!.label }));
}

export function ConsoleShell({ console: consoleName, title }: Props) {
  const [open, setOpen] = useState(false);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.auth.user);
  const theme = useAppSelector((state) => state.ui.theme);
  const params = useParams({ strict: false });
  const prefix = consoleName === 'hq' ? '/hq/' : '/outlet/$outletSlug/';
  const items = useNavItems(prefix);
  const ThemeIcon = THEME_ICON[theme];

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

  return (
    <div data-console={consoleName} className="min-h-dvh bg-background text-foreground">
      <header className="shell-header">
        <Button variant="ghost" className="md:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
          <Menu className="size-5" />
        </Button>
        <h1 className="truncate font-semibold">{title}</h1>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-sm text-muted sm:inline">{user?.name}</span>
          <Button
            variant="ghost"
            aria-label={`Theme: ${theme}`}
            onClick={() => dispatch(setTheme(NEXT_THEME[theme]))}
          >
            <ThemeIcon className="size-5" />
          </Button>
          <Button variant="secondary" onClick={signOut}>
            <LogOut className="size-4" />
            <span className="hidden sm:inline">Sign out</span>
          </Button>
        </div>
      </header>

      {open && <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}
      <aside className={cn('shell-sidebar', open && 'shell-sidebar-open')} aria-label="Main menu">
        <div className="flex items-center justify-between p-3 md:hidden">
          <span className="font-semibold">Menu</span>
          <Button variant="ghost" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X className="size-5" />
          </Button>
        </div>
        <nav className="flex flex-col gap-1 p-2">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to as never}
              params={params as never}
              className="shell-link"
              activeProps={{ className: 'shell-link shell-link-active' }}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      <main className="shell-main">
        <Outlet />
      </main>
    </div>
  );
}
