import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { Role, StaffUser } from '@/types/api';
import { hqSession, openApp, server, signIn, setupTestServer } from '../helpers/app';

setupTestServer();

const user = (over: Partial<StaffUser> = {}): StaffUser => ({
  username: 'merchandiser',
  name: 'Mina Merchant',
  email: 'mina@x.test',
  is_active: true,
  last_login_at: null,
  created_at: '2026-01-01T00:00:00Z',
  outlet_slug: null,
  roles: [{ slug: 'merchandiser', name: 'Merchandiser' }],
  ...over,
});

const role = (slug: string, name: string): Role => ({
  slug,
  name,
  scope: 'HQ',
  is_system: false,
  permissions: [],
  user_count: 0,
});

const ok = (data: unknown, meta?: unknown) => HttpResponse.json({ status: 200, message: 'OK', data, meta });
const meta = (totalItems: number) => ({ currentPage: 1, totalPages: 1, totalItems });

/** Answers the user list (recording its query strings) and the role list. */
const replies = (items: StaffUser[] = [user()]) => {
  const calls: URLSearchParams[] = [];
  server.use(
    http.get('*/api/v1/hq/roles', () => ok([role('super-admin', 'Super Admin'), role('merchandiser', 'Merchandiser')])),
    http.get('*/api/v1/hq/users', ({ request }) => {
      calls.push(new URL(request.url).searchParams);
      return ok(items, meta(items.length));
    })
  );
  return calls;
};

const openUsers = async (path = '/hq/users') => {
  signIn(hqSession(['hq.users.manage', 'hq.roles.manage']));
  return openApp(path);
};

describe('HQ users page', () => {
  it('lists users with roles and access', async () => {
    replies([user(), user({ username: 'old', name: 'Old Timer', is_active: false, roles: [] })]);
    await openUsers();
    expect(await screen.findByRole('link', { name: 'Mina Merchant' })).toHaveAttribute('href', '/hq/users/merchandiser');
    expect(screen.getByText('Merchandiser')).toBeInTheDocument();
    expect(screen.getByText('Old Timer')).toBeInTheDocument();
    expect(screen.getByText('Inactive')).toBeInTheDocument();
    expect(document.title).toBe('Users · OutletPOS');
  });

  it('shows an empty state', async () => {
    replies([]);
    await openUsers();
    expect(await screen.findByText('No users found')).toBeInTheDocument();
  });

  it('sends the access filter to the server and keeps it in the address bar', async () => {
    const calls = replies();
    const router = await openUsers();
    await screen.findByText('Mina Merchant');
    await userEvent.selectOptions(screen.getByLabelText('Access'), 'no');
    await waitFor(() => expect(calls.at(-1)?.get('is_active')).toBe('no'));
    expect(router.state.location.search).toMatchObject({ is_active: 'no' });
  });

  it('keeps people without the users permission out', async () => {
    signIn(hqSession(['catalog.manage']));
    const router = await openApp('/hq/users');
    expect(router.state.location.pathname).toBe('/forbidden');
  });

  describe('create', () => {
    const fill = async () => {
      const form = within(screen.getByRole('dialog'));
      await userEvent.type(form.getByLabelText('Name'), 'New Person');
      await userEvent.type(form.getByLabelText('Username'), 'new.person');
      await userEvent.type(form.getByLabelText('Email'), 'new@x.test');
      await userEvent.type(form.getByLabelText('Password'), 'long-enough-1');
    };

    it('checks every field before sending anything', async () => {
      replies();
      let posted = false;
      server.use(http.post('*/api/v1/hq/users', () => ((posted = true), ok({}))));
      await openUsers();
      await screen.findByText('Mina Merchant');
      await userEvent.click(screen.getByRole('button', { name: /New user/ }));
      const form = within(screen.getByRole('dialog'));
      await userEvent.type(form.getByLabelText('Username'), 'A');
      await userEvent.type(form.getByLabelText('Email'), 'nope');
      await userEvent.type(form.getByLabelText('Password'), 'short');
      await userEvent.click(form.getByRole('button', { name: 'Create user' }));

      expect(await form.findByText('At least 2 characters')).toBeInTheDocument();
      expect(form.getByText('3 to 60 characters: a-z, 0-9, dot, dash, underscore')).toBeInTheDocument();
      expect(form.getByText('Enter a valid email address')).toBeInTheDocument();
      expect(form.getByText('At least 8 characters')).toBeInTheDocument();
      expect(posted).toBe(false);
    });

    it('posts the form with the chosen roles, then says it worked', async () => {
      replies();
      let body: Record<string, unknown> = {};
      server.use(
        http.post('*/api/v1/hq/users', async ({ request }) => {
          body = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({ status: 201, message: 'Created', data: user() }, { status: 201 });
        })
      );
      await openUsers();
      await screen.findByText('Mina Merchant');
      await userEvent.click(screen.getByRole('button', { name: /New user/ }));
      await fill();
      await userEvent.click(await within(screen.getByRole('dialog')).findByLabelText('Merchandiser'));
      await userEvent.click(screen.getByRole('button', { name: 'Create user' }));

      expect(await screen.findByText('User created')).toBeInTheDocument();
      expect(body).toEqual({
        name: 'New Person',
        username: 'new.person',
        email: 'new@x.test',
        password: 'long-enough-1',
        role_slugs: ['merchandiser'],
      });
    });

    it('puts a server error on its field', async () => {
      replies();
      server.use(
        http.post('*/api/v1/hq/users', () =>
          HttpResponse.json(
            { status: 400, message: 'Validation error', errors: ['username is already taken'] },
            { status: 400 }
          )
        )
      );
      await openUsers();
      await screen.findByText('Mina Merchant');
      await userEvent.click(screen.getByRole('button', { name: /New user/ }));
      await fill();
      await userEvent.click(screen.getByRole('button', { name: 'Create user' }));
      expect(await screen.findByText('username is already taken')).toBeInTheDocument();
    });
  });

  describe('edit and roles', () => {
    it('sends only the changed password when one is typed, and the access switch', async () => {
      replies();
      let body: Record<string, unknown> = {};
      server.use(
        http.patch('*/api/v1/hq/users/merchandiser', async ({ request }) => {
          body = (await request.json()) as Record<string, unknown>;
          return ok(user());
        })
      );
      await openUsers();
      await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
      const form = within(screen.getByRole('dialog'));
      await userEvent.click(form.getByLabelText('Active (can sign in)'));
      await userEvent.click(form.getByRole('button', { name: 'Save changes' }));
      expect(await screen.findByText('User updated')).toBeInTheDocument();
      expect(body).toEqual({ name: 'Mina Merchant', email: 'mina@x.test', is_active: false });
    });

    it('rejects a short new password', async () => {
      replies();
      await openUsers();
      await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
      const form = within(screen.getByRole('dialog'));
      await userEvent.type(form.getByLabelText(/New password/), 'short');
      await userEvent.click(form.getByRole('button', { name: 'Save changes' }));
      expect(await form.findByText('At least 8 characters')).toBeInTheDocument();
    });

    it('replaces the roles', async () => {
      replies();
      let body: Record<string, unknown> = {};
      server.use(
        http.put('*/api/v1/hq/users/merchandiser/roles', async ({ request }) => {
          body = (await request.json()) as Record<string, unknown>;
          return ok(user());
        })
      );
      await openUsers();
      await userEvent.click(await screen.findByRole('button', { name: 'Roles' }));
      const dialog = within(screen.getByRole('dialog'));
      expect(await dialog.findByLabelText('Merchandiser')).toBeChecked();
      await userEvent.click(dialog.getByLabelText('Super Admin'));
      await userEvent.click(dialog.getByRole('button', { name: 'Save roles' }));
      expect(await screen.findByText('Roles updated')).toBeInTheDocument();
      expect(body).toEqual({ role_slugs: ['merchandiser', 'super-admin'] });
    });
  });
});

describe('HQ user view', () => {
  const open = async (item: StaffUser = user()) => {
    server.use(
      http.get('*/api/v1/hq/users/merchandiser', () => ok(item)),
      http.get('*/api/v1/hq/roles', () => ok([role('merchandiser', 'Merchandiser')]))
    );
    return openUsers('/hq/users/merchandiser');
  };

  it('shows every field, including the username', async () => {
    await open(user({ last_login_at: '2026-02-03T10:00:00Z' }));
    expect(await screen.findByRole('heading', { name: 'Mina Merchant' })).toBeInTheDocument();
    const details = within((await screen.findByText('Username')).closest('dl')!);
    expect(details.getByText('merchandiser', { selector: 'code' })).toBeInTheDocument();
    expect(details.getByText('mina@x.test')).toBeInTheDocument();
    expect(details.getByText('Merchandiser')).toBeInTheDocument();
    expect(document.title).toBe('Mina Merchant · OutletPOS');
  });

  it('says "Never" when the user has not signed in', async () => {
    await open();
    expect(await screen.findByText('Never')).toBeInTheDocument();
  });

  it('shows the server message when the user does not exist', async () => {
    server.use(
      http.get('*/api/v1/hq/users/merchandiser', () =>
        HttpResponse.json({ status: 404, message: 'User not found' }, { status: 404 })
      )
    );
    await openUsers('/hq/users/merchandiser');
    expect(await screen.findByText('User not found')).toBeInTheDocument();
  });

  it('edits from the view', async () => {
    let item = user();
    server.use(
      http.get('*/api/v1/hq/users/merchandiser', () => ok(item)),
      http.patch('*/api/v1/hq/users/merchandiser', async ({ request }) => {
        item = { ...item, ...((await request.json()) as Partial<StaffUser>) };
        return ok(item);
      })
    );
    await openUsers('/hq/users/merchandiser');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const name = within(screen.getByRole('dialog')).getByLabelText('Name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Mina Merchant Jr');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('heading', { name: 'Mina Merchant Jr' })).toBeInTheDocument();
  });
});
