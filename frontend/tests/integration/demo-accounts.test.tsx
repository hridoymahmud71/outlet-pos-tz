import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

/** The demo box reads its env at import time, so each case loads the component fresh. */
async function renderWith(password: string) {
  vi.stubEnv('VITE_DEMO_PASSWORD', password);
  vi.resetModules();
  const { DemoAccounts } = await import('@/features/auth/components/DemoAccounts');
  const onPick = vi.fn();
  render(<DemoAccounts onPick={onPick} />);
  return onPick;
}

describe('DemoAccounts', () => {
  it('renders nothing when no demo password is configured', async () => {
    await renderWith('');
    expect(screen.queryByRole('region', { name: 'Demo accounts' })).not.toBeInTheDocument();
  });

  it('lists the admin and both outlet managers', async () => {
    await renderWith('demo-pass');
    expect(screen.getByText('admin')).toBeInTheDocument();
    expect(screen.getByText('gulshan-manager')).toBeInTheDocument();
    expect(screen.getByText('dhanmondi-manager')).toBeInTheDocument();
  });

  it('fills the form with the chosen account', async () => {
    const onPick = await renderWith('demo-pass');
    const rows = screen.getAllByRole('button', { name: 'Use' });
    await userEvent.click(rows[1]);
    expect(onPick).toHaveBeenCalledWith('gulshan-manager', 'demo-pass');
  });
});
