import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Role, StaffUser } from '@/types/api';
import { hqSession, openApp, outletSession, server, setupTestServer, signIn } from '../helpers/app';
import { outletRole, staffHandlers, staffUser } from '../helpers/staff';

setupTestServer();

const MANAGER = staffUser({
  username: 'gulshan-manager',
  name: 'Gulshan Manager',
  email: 'manager@x.test',
  roles: [{ slug: 'outlet-manager', name: 'Outlet Manager' }],
});
const CASHIER = staffUser();
const DEPUTY = staffUser({
  username: 'deputy',
  name: 'Gulshan Deputy',
  email: 'deputy@x.test',
  roles: [{ slug: 'outlet-manager', name: 'Outlet Manager' }],
});
const FORMER = staffUser({ username: 'old-hand', name: 'Old Hand', email: 'old@x.test', is_active: false, roles: [] });

const SYSTEM_ROLE = outletRole({
  slug: 'outlet-manager',
  name: 'Outlet Manager',
  is_system: true,
  permissions: ['pos.sell', 'sales.view', 'sales.void', 'inventory.manage'],
  user_count: 2,
});
const CASHIER_ROLE = outletRole();
const UNUSED_ROLE = outletRole({ slug: 'trainee', name: 'Trainee', permissions: ['pos.sell'], user_count: 0 });

/** What this manager holds: the staff and role pages, and some outlet permissions, but not sales.void. */
const MANAGER_PERMISSIONS = ['outlet.users.manage', 'outlet.roles.manage', 'pos.sell', 'sales.view', 'inventory.manage'];

const open = async (
  path: string,
  permissions: string[] = MANAGER_PERMISSIONS,
  users: StaffUser[] = [MANAGER, CASHIER, DEPUTY, FORMER],
  roles: Role[] = [SYSTEM_ROLE, CASHIER_ROLE, UNUSED_ROLE]
) => {
  // Copies: the handlers change the lists in place, and tests must not leak into each other.
  const api = staffHandlers([...users], [...roles]);
  server.use(...api.handlers);
  signIn(outletSession(permissions, undefined, 'gulshan-manager'));
  const router = await openApp(path);
  return { ...api, router };
};

// Looked up inside the table: the signed-in person's name is also shown in the menu at the top.
const row = async (name: string) =>
  within((await within(await screen.findByRole('table')).findByText(name)).closest('tr') as HTMLElement);

describe('staff page', () => {
  it('lists the staff of the outlet with roles and access, and names are not links', async () => {
    await open('/outlet/gulshan/staff');
    expect(await screen.findByRole('heading', { name: 'Staff' })).toBeInTheDocument();
    const cashier = await row('Gulshan Cashier');
    expect(cashier.getByText('Cashier')).toBeInTheDocument();
    expect((await row('Old Hand')).getByText('Inactive')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Gulshan Cashier' })).not.toBeInTheDocument();
    expect(document.title).toBe('Staff · OutletPOS');
  });

  it('puts Staff and Roles in the menu for a manager', async () => {
    await open('/outlet/gulshan/staff', ['outlet.users.manage', 'outlet.roles.manage']);
    await screen.findByRole('table');
    const nav = within(screen.getByRole('complementary', { name: 'Main menu' }));
    expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual(['Staff', 'Roles']);
  });

  it('asks the server for the access filter and the search, from the first page', async () => {
    const { userCalls, router } = await open('/outlet/gulshan/staff');
    await screen.findByRole('table');
    await userEvent.selectOptions(screen.getByLabelText('Access'), 'no');
    await waitFor(() => expect(userCalls.at(-1)?.get('is_active')).toBe('no'));
    expect(router.state.location.search).toMatchObject({ is_active: 'no' });
    await userEvent.selectOptions(screen.getByLabelText('Access'), '');
    await userEvent.type(screen.getByLabelText('Search'), 'deputy');
    await waitFor(() => expect(userCalls.some((params) => params.get('search') === 'deputy')).toBe(true));
    expect(await screen.findByText('Gulshan Deputy')).toBeInTheDocument();
  });

  describe('create', () => {
    it('shows the outlet roles, with the manager role there but not tickable, and creates the person', async () => {
      const { log } = await open('/outlet/gulshan/staff');
      await userEvent.click(await screen.findByRole('button', { name: /New staff member/ }));
      const dialog = within(screen.getByRole('dialog', { name: 'New staff member' }));
      expect(await dialog.findByLabelText('Cashier')).toBeInTheDocument();
      expect(dialog.getByLabelText(/Outlet Manager/)).toBeDisabled();
      expect(dialog.getByText('(set by head office)')).toBeInTheDocument();

      await userEvent.type(dialog.getByLabelText('Name'), 'New Person');
      await userEvent.type(dialog.getByLabelText('Username'), 'new.person');
      await userEvent.type(dialog.getByLabelText('Email'), 'new@x.test');
      await userEvent.type(dialog.getByLabelText('Password'), 'long-enough-1');
      await userEvent.click(dialog.getByLabelText('Cashier'));
      await userEvent.click(dialog.getByRole('button', { name: 'Create user' }));

      expect(await screen.findByText('User created')).toBeInTheDocument();
      expect(log).toEqual([
        {
          method: 'POST',
          path: 'users',
          body: { name: 'New Person', username: 'new.person', email: 'new@x.test', password: 'long-enough-1', role_slugs: ['cashier'] },
        },
      ]);
      expect(await screen.findByText('New Person')).toBeInTheDocument();
    });

    it('checks the fields before sending anything', async () => {
      const { log } = await open('/outlet/gulshan/staff');
      await userEvent.click(await screen.findByRole('button', { name: /New staff member/ }));
      const dialog = within(screen.getByRole('dialog'));
      await userEvent.type(dialog.getByLabelText('Username'), 'A');
      await userEvent.type(dialog.getByLabelText('Password'), 'short');
      await userEvent.click(dialog.getByRole('button', { name: 'Create user' }));
      expect(await dialog.findByText('At least 2 characters')).toBeInTheDocument();
      expect(dialog.getByText('At least 8 characters')).toBeInTheDocument();
      expect(log).toEqual([]);
    });
  });

  describe('edit', () => {
    it('does not let a manager deactivate their own account', async () => {
      await open('/outlet/gulshan/staff');
      await userEvent.click((await row('Gulshan Manager')).getByRole('button', { name: 'Edit' }));
      const dialog = within(screen.getByRole('dialog'));
      expect(dialog.getByLabelText('Active (can sign in)')).toBeDisabled();
      expect(dialog.getByText('You cannot deactivate your own account.')).toBeInTheDocument();
    });

    it('deactivates someone else, sending only what changed fields the form holds', async () => {
      const { log } = await open('/outlet/gulshan/staff');
      await userEvent.click((await row('Gulshan Cashier')).getByRole('button', { name: 'Edit' }));
      const dialog = within(screen.getByRole('dialog'));
      await userEvent.click(dialog.getByLabelText('Active (can sign in)'));
      await userEvent.click(dialog.getByRole('button', { name: 'Save changes' }));
      expect(await screen.findByText('User updated')).toBeInTheDocument();
      expect(log).toEqual([
        { method: 'PATCH', path: 'users/gulshan-cashier', body: { name: 'Gulshan Cashier', email: 'cashier@x.test', is_active: false } },
      ]);
      expect((await row('Gulshan Cashier')).getByText('Inactive')).toBeInTheDocument();
    });
  });

  describe('roles of a person', () => {
    it('switches the Roles button off, and says why, for yourself and for managers', async () => {
      await open('/outlet/gulshan/staff');
      const mine = (await row('Gulshan Manager')).getByRole('button', { name: 'Roles' });
      expect(mine).toBeDisabled();
      expect(mine).toHaveAttribute('title', 'You cannot change your own roles');
      const deputy = (await row('Gulshan Deputy')).getByRole('button', { name: 'Roles' });
      expect(deputy).toBeDisabled();
      expect(deputy).toHaveAttribute('title', 'Managers are appointed by head office');
      expect((await row('Gulshan Cashier')).getByRole('button', { name: 'Roles' })).toBeEnabled();
    });

    it('replaces the roles of a member of staff', async () => {
      const { log } = await open('/outlet/gulshan/staff');
      await userEvent.click((await row('Gulshan Cashier')).getByRole('button', { name: 'Roles' }));
      const dialog = within(screen.getByRole('dialog'));
      expect(await dialog.findByLabelText('Cashier')).toBeChecked();
      await userEvent.click(dialog.getByLabelText('Trainee'));
      await userEvent.click(dialog.getByRole('button', { name: 'Save roles' }));
      expect(await screen.findByText('Roles updated')).toBeInTheDocument();
      expect(log).toEqual([{ method: 'PUT', path: 'users/gulshan-cashier/roles', body: { role_slugs: ['cashier', 'trainee'] } }]);
    });
  });

  describe('who can open it', () => {
    it('needs outlet.users.manage', async () => {
      signIn(outletSession(['pos.sell']));
      expect((await openApp('/outlet/gulshan/staff')).state.location.pathname).toBe('/forbidden');
    });

    it('lets an HQ user in who may enter outlets and manage their staff', async () => {
      const api = staffHandlers([CASHIER], [CASHIER_ROLE]);
      server.use(...api.handlers);
      signIn(hqSession(['outlet.users.manage', 'outlets.access']));
      const router = await openApp('/outlet/gulshan/staff');
      expect(await screen.findByText('Gulshan Cashier')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/outlet/gulshan/staff');
    });

    it('keeps an outlet user out of another outlet', async () => {
      signIn(outletSession(['outlet.users.manage']));
      expect((await openApp('/outlet/dhanmondi/staff')).state.location.pathname).toBe('/forbidden');
    });
  });
});

describe('outlet roles page', () => {
  it('lists the roles of the outlet with counts, marks the system role, and asks only for outlet permissions', async () => {
    const { permissionCalls } = await open('/outlet/gulshan/roles');
    expect(await screen.findByRole('heading', { name: 'Roles' })).toBeInTheDocument();
    const system = await row('Outlet Manager');
    expect(system.getByText('System')).toBeInTheDocument();
    expect(system.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect((await row('Cashier')).getByText('2')).toBeInTheDocument(); // permissions
    await userEvent.click((await row('Trainee')).getByRole('button', { name: 'Edit' }));
    await within(screen.getByRole('dialog')).findByLabelText(/pos\.sell/);
    expect(permissionCalls.at(-1)?.get('scope')).toBe('OUTLET');
    expect(document.title).toBe('Roles · OutletPOS');
  });

  it('shows only outlet permissions, and a manager cannot tick one they do not hold', async () => {
    const { log } = await open('/outlet/gulshan/roles');
    await userEvent.click(await screen.findByRole('button', { name: /New role/ }));
    const dialog = within(screen.getByRole('dialog'));
    const sellField = await dialog.findByLabelText(/pos\.sell/);
    expect(dialog.queryByText('Head office')).not.toBeInTheDocument();
    expect(sellField).toBeEnabled();
    const voidField = dialog.getByLabelText(/sales\.void/);
    expect(voidField).toBeDisabled();
    expect(voidField.closest('label')).toHaveAttribute('title', expect.stringContaining('do not hold'));

    await userEvent.type(dialog.getByLabelText('Name'), 'Floor staff');
    await userEvent.click(sellField);
    await userEvent.click(dialog.getByLabelText(/sales\.view/));
    await userEvent.click(dialog.getByRole('button', { name: 'Create role' }));
    expect(await screen.findByText('Role created')).toBeInTheDocument();
    expect(log).toEqual([{ method: 'POST', path: 'roles', body: { name: 'Floor staff', permissions: ['pos.sell', 'sales.view'] } }]);
    expect(await screen.findByText('Floor staff')).toBeInTheDocument();
  });

  it('needs a name and at least one permission, and shows the server message for a taken name', async () => {
    const { log } = await open('/outlet/gulshan/roles');
    await userEvent.click(await screen.findByRole('button', { name: /New role/ }));
    const dialog = within(screen.getByRole('dialog'));
    await dialog.findByLabelText(/pos\.sell/);
    await userEvent.click(dialog.getByRole('button', { name: 'Create role' }));
    expect(await dialog.findByText('At least 2 characters')).toBeInTheDocument();
    expect(dialog.getByText('Choose at least one permission')).toBeInTheDocument();
    expect(log).toEqual([]);

    await userEvent.type(dialog.getByLabelText('Name'), 'Cashier');
    await userEvent.click(dialog.getByLabelText(/pos\.sell/));
    await userEvent.click(dialog.getByRole('button', { name: 'Create role' }));
    expect(await dialog.findByText('A role with this name already exists')).toBeInTheDocument();
  });

  it('opens the system role read-only', async () => {
    await open('/outlet/gulshan/roles');
    await userEvent.click((await row('Outlet Manager')).getByRole('button', { name: 'View' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(await dialog.findByText(/system role/)).toBeInTheDocument();
    expect(dialog.getByLabelText(/pos\.sell/)).toBeDisabled();
    expect(dialog.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
  });

  it('edits a role', async () => {
    const { log } = await open('/outlet/gulshan/roles');
    await userEvent.click((await row('Cashier')).getByRole('button', { name: 'Edit' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(await dialog.findByLabelText(/sales\.view/)).toBeChecked();
    await userEvent.click(dialog.getByLabelText(/sales\.view/));
    await userEvent.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Role updated')).toBeInTheDocument();
    expect(log).toEqual([{ method: 'PATCH', path: 'roles/cashier', body: { name: 'Cashier', permissions: ['pos.sell'] } }]);
  });

  it('deletes a role nobody has after asking, and shows why one in use stays', async () => {
    const { log } = await open('/outlet/gulshan/roles');
    await userEvent.click((await row('Cashier')).getByRole('button', { name: 'Delete' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete role' }));
    expect(await screen.findByText('This role is still assigned to users')).toBeInTheDocument();

    await userEvent.click((await row('Trainee')).getByRole('button', { name: 'Delete' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete role' }));
    expect(await screen.findByText('Role deleted')).toBeInTheDocument();
    expect(log.filter((entry) => entry.method === 'DELETE').map((entry) => entry.path)).toEqual([
      'roles/cashier',
      'roles/trainee',
    ]);
  });

  it('needs outlet.roles.manage, and the right outlet', async () => {
    signIn(outletSession(['outlet.users.manage']));
    expect((await openApp('/outlet/gulshan/roles')).state.location.pathname).toBe('/forbidden');
  });

  it('keeps an outlet user out of another outlet', async () => {
    signIn(outletSession(['outlet.roles.manage']));
    expect((await openApp('/outlet/dhanmondi/roles')).state.location.pathname).toBe('/forbidden');
  });
});
