import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { PermissionInfo, Role } from '@/types/api';
import { hqSession, openApp, server, signIn, setupTestServer } from '../helpers/app';

setupTestServer();

const role = (over: Partial<Role> = {}): Role => ({
  slug: 'merchandiser',
  name: 'Merchandiser',
  scope: 'HQ',
  is_system: false,
  permissions: ['catalog.manage'],
  user_count: 2,
  ...over,
});

const catalog: PermissionInfo[] = [
  { code: 'catalog.manage', scope: 'HQ', description: 'Create and edit products' },
  { code: 'outlets.manage', scope: 'HQ', description: 'Create and edit outlets' },
  { code: 'pos.sell', scope: 'OUTLET', description: 'Sell at the till' },
];

const ok = (data: unknown) => HttpResponse.json({ status: 200, message: 'OK', data });

const replies = (roles: Role[] = [role(), role({ slug: 'super-admin', name: 'Super Admin', is_system: true })]) =>
  server.use(
    http.get('*/api/v1/hq/roles', () => ok(roles)),
    http.get('*/api/v1/permissions', () => ok(catalog))
  );

const openRoles = async () => {
  signIn(hqSession(['hq.roles.manage']));
  return openApp('/hq/roles');
};

describe('HQ roles page', () => {
  it('lists roles with their counts and marks system roles', async () => {
    replies();
    await openRoles();
    expect(await screen.findByText('Merchandiser')).toBeInTheDocument();
    expect(screen.getByText('System')).toBeInTheDocument();
    expect(document.title).toBe('Roles · OutletPOS');
  });

  it('keeps people without the roles permission out', async () => {
    signIn(hqSession(['catalog.manage']));
    const router = await openApp('/hq/roles');
    expect(router.state.location.pathname).toBe('/forbidden');
  });

  it('shows a system role read-only, with no delete', async () => {
    replies();
    await openRoles();
    await screen.findByText('Merchandiser');
    const row = within(screen.getByText('Super Admin').closest('tr')!);
    expect(row.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    await userEvent.click(row.getByRole('button', { name: 'View' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(await dialog.findByText(/system role/)).toBeInTheDocument();
    expect(dialog.getByLabelText(/catalog\.manage/)).toBeDisabled();
    expect(dialog.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
  });

  describe('create', () => {
    it('needs a name and at least one permission before sending', async () => {
      replies();
      let posted = false;
      server.use(http.post('*/api/v1/hq/roles', () => ((posted = true), ok({}))));
      await openRoles();
      await screen.findByText('Merchandiser');
      await userEvent.click(screen.getByRole('button', { name: /New role/ }));
      const form = within(screen.getByRole('dialog'));
      await form.findByLabelText(/pos\.sell/);
      await userEvent.click(form.getByRole('button', { name: 'Create role' }));
      expect(await form.findByText('At least 2 characters')).toBeInTheDocument();
      expect(form.getByText('Choose at least one permission')).toBeInTheDocument();
      expect(posted).toBe(false);
    });

    it('groups the catalog and posts the choice', async () => {
      replies();
      let body: Record<string, unknown> = {};
      server.use(
        http.post('*/api/v1/hq/roles', async ({ request }) => {
          body = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({ status: 201, message: 'Created', data: role() }, { status: 201 });
        })
      );
      await openRoles();
      await screen.findByText('Merchandiser');
      await userEvent.click(screen.getByRole('button', { name: /New role/ }));
      const form = within(screen.getByRole('dialog'));
      expect(await form.findByText('Head office')).toBeInTheDocument();
      expect(form.getByText('Outlet')).toBeInTheDocument();
      await userEvent.type(form.getByLabelText('Name'), 'Auditor');
      await userEvent.click(form.getByLabelText(/outlets\.manage/));
      await userEvent.click(form.getByLabelText(/pos\.sell/));
      await userEvent.click(form.getByRole('button', { name: 'Create role' }));
      expect(await screen.findByText('Role created')).toBeInTheDocument();
      expect(body).toEqual({ name: 'Auditor', permissions: ['outlets.manage', 'pos.sell'] });
    });

    it('puts a server error on its field', async () => {
      replies();
      server.use(
        http.post('*/api/v1/hq/roles', () =>
          HttpResponse.json({ status: 409, message: 'A role with this name already exists' }, { status: 409 })
        )
      );
      await openRoles();
      await screen.findByText('Merchandiser');
      await userEvent.click(screen.getByRole('button', { name: /New role/ }));
      const form = within(screen.getByRole('dialog'));
      await userEvent.type(await form.findByLabelText('Name'), 'Merchandiser');
      await userEvent.click(form.getByLabelText(/pos\.sell/));
      await userEvent.click(form.getByRole('button', { name: 'Create role' }));
      expect(await form.findByText('A role with this name already exists')).toBeInTheDocument();
    });
  });

  it('edits a custom role', async () => {
    replies();
    let body: Record<string, unknown> = {};
    server.use(
      http.patch('*/api/v1/hq/roles/merchandiser', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return ok(role());
      })
    );
    await openRoles();
    const row = within((await screen.findByText('Merchandiser')).closest('tr')!);
    await userEvent.click(row.getByRole('button', { name: 'Edit' }));
    const form = within(screen.getByRole('dialog'));
    expect(await form.findByLabelText(/catalog\.manage/)).toBeChecked();
    await userEvent.click(form.getByLabelText(/pos\.sell/));
    await userEvent.click(form.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Role updated')).toBeInTheDocument();
    expect(body).toEqual({ name: 'Merchandiser', permissions: ['catalog.manage', 'pos.sell'] });
  });

  it('deletes a custom role after asking', async () => {
    replies();
    let deleted = false;
    server.use(
      http.delete('*/api/v1/hq/roles/merchandiser', () => {
        deleted = true;
        return HttpResponse.json({ status: 200, message: 'Role deleted' });
      })
    );
    await openRoles();
    const row = within((await screen.findByText('Merchandiser')).closest('tr')!);
    await userEvent.click(row.getByRole('button', { name: 'Delete' }));
    expect(deleted).toBe(false);
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete role' }));
    expect(await screen.findByText('Role deleted')).toBeInTheDocument();
    expect(deleted).toBe(true);
  });

  it('shows the server message when a role is still in use', async () => {
    replies();
    server.use(
      http.delete('*/api/v1/hq/roles/merchandiser', () =>
        HttpResponse.json({ status: 409, message: 'This role is still assigned to users' }, { status: 409 })
      )
    );
    await openRoles();
    const row = within((await screen.findByText('Merchandiser')).closest('tr')!);
    await userEvent.click(row.getByRole('button', { name: 'Delete' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete role' }));
    expect(await screen.findByText('This role is still assigned to users')).toBeInTheDocument();
  });
});
