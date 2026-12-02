import { Check, ChevronDown, LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { useSignOut } from '@/features/auth/hooks';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setTheme, type ThemeMode } from '@/store/uiSlice';
import { Avatar } from '@/components/common/Avatar';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/DropdownMenu';

const THEMES: { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
  { mode: 'system', label: 'System', icon: Monitor },
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'dark', label: 'Dark', icon: Moon },
];

export function UserMenu() {
  const dispatch = useAppDispatch();
  const signOut = useSignOut();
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
      <DropdownMenuItem destructive onSelect={() => void signOut()}>
        <LogOut className="size-4" />
        Sign out
      </DropdownMenuItem>
    </DropdownMenu>
  );
}
