import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { Product } from '@/types/api';
import { hqSession, openApp, server, signIn, setupTestServer } from '../helpers/app';

setupTestServer();

const product = (over: Partial<Product> = {}): Product => ({
  slug: 'linen-shirt',
  sku: 'LS-WHT-M',
  barcode: '2000000000012',
  name: 'Linen Shirt',
  category: 'Shirts',
  description: null,
  base_price: '1850.00',
  status: 'ACTIVE',
  status_changed_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  ...over,
});

const meta = (totalItems: number, currentPage = 1, totalPages = 1) => ({ currentPage, totalPages, totalItems });

/** Answers GET /products and records the query strings it was called with. */
const listReplies = (items: Product[], pageMeta = meta(items.length)) => {
  const calls: URLSearchParams[] = [];
  server.use(
    http.get('*/api/v1/products/categories', () =>
      HttpResponse.json({ status: 200, message: 'OK', data: ['Jackets', 'Shirts', 'T-Shirts'] })
    ),
    http.get('*/api/v1/products', ({ request }) => {
      calls.push(new URL(request.url).searchParams);
      return HttpResponse.json({ status: 200, message: 'OK', data: items, meta: pageMeta });
    })
  );
  return calls;
};

const openProducts = async (path = '/hq/products') => {
  signIn(hqSession(['catalog.manage']));
  return openApp(path);
};

describe('HQ products page', () => {
  it('lists products with price, status and the right actions', async () => {
    listReplies([
      product(),
      product({ slug: 'old-tee', name: 'Old Tee', sku: 'OT-1', status: 'DISCONTINUED', base_price: '500.00' }),
    ]);
    await openProducts();

    const row = (await screen.findByText('Linen Shirt')).closest('tr')!;
    expect(within(row).getByText(/1,850\.00/)).toBeInTheDocument();
    expect(within(row).getByText('Active')).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'Status' })).toBeInTheDocument();

    const old = screen.getByText('Old Tee').closest('tr')!;
    expect(within(old).getByText('Discontinued')).toBeInTheDocument();
    expect(within(old).queryByRole('button', { name: 'Status' })).not.toBeInTheDocument(); // final state
  });

  it('shows an empty state and an error state with retry', async () => {
    listReplies([]);
    await openProducts();
    expect(await screen.findByText('No products found')).toBeInTheDocument();
  });

  it('shows the server message when loading fails, and can retry', async () => {
    let fail = true;
    server.use(
      http.get('*/api/v1/products', () =>
        fail
          ? HttpResponse.json({ status: 500, message: 'Database is down' }, { status: 500 })
          : HttpResponse.json({ status: 200, message: 'OK', data: [product()], meta: meta(1) })
      )
    );
    await openProducts();
    expect(await screen.findByText('Database is down', undefined, { timeout: 4000 })).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Linen Shirt')).toBeInTheDocument();
  });

  it('sends the search text, once the user stops typing, and keeps it in the address', async () => {
    const calls = listReplies([product()]);
    const router = await openProducts();
    await screen.findByText('Linen Shirt');
    await userEvent.type(screen.getByLabelText('Search'), 'shirt');
    await waitFor(() => expect(calls.at(-1)?.get('search')).toBe('shirt'));
    expect(router.state.location.search).toMatchObject({ search: 'shirt' });
    // Typing 5 letters must not have made 5 requests.
    expect(calls.filter((c) => c.get('search')).length).toBe(1);
  });

  it('starts from the filters in the address', async () => {
    const calls = listReplies([product()]);
    await openProducts('/hq/products?search=tee&status=INACTIVE&page=2');
    await screen.findByText('Linen Shirt');
    expect(Object.fromEntries(calls[0])).toMatchObject({ search: 'tee', status: 'INACTIVE', page: '2', limit: '20' });
    expect(screen.getByLabelText('Search')).toHaveValue('tee');
  });

  it('filters by status and goes back to page 1', async () => {
    const calls = listReplies([product()], meta(40, 2, 2));
    await openProducts('/hq/products?page=2');
    await screen.findByText('Linen Shirt');
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'all');
    await waitFor(() => expect(calls.at(-1)?.get('status')).toBe('all'));
    expect(calls.at(-1)?.get('page')).toBeNull();
  });

  it('pages forward', async () => {
    const calls = listReplies([product()], meta(40, 1, 2));
    await openProducts();
    await screen.findByText('Linen Shirt');
    expect(screen.getByRole('button', { name: /Previous/ })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(calls.at(-1)?.get('page')).toBe('2'));
  });

  describe('category filter', () => {
    it('offers the categories in use, filters by the chosen one, and clears it', async () => {
      const calls = listReplies([product()]);
      const router = await openProducts();
      await screen.findByText('Linen Shirt');

      await userEvent.click(screen.getByRole('combobox', { name: 'Category' }));
      expect(await screen.findByRole('option', { name: 'T-Shirts' })).toBeInTheDocument();
      await userEvent.click(screen.getByRole('option', { name: 'Jackets' }));
      await waitFor(() => expect(calls.at(-1)?.get('category')).toBe('Jackets'));

      await userEvent.click(screen.getByRole('button', { name: 'Clear Category' }));
      // The unfiltered list is still cached, so no new request: check the box and the address bar.
      await waitFor(() => expect(screen.getByRole('combobox', { name: 'Category' })).toHaveValue(''));
      expect(router.state.location.search).not.toHaveProperty('category');
    });

    it('narrows the options while typing and reads the category from the address bar', async () => {
      const calls = listReplies([product()]);
      await openProducts('/hq/products?category=Shirts');
      await screen.findByText('Linen Shirt');
      expect(calls[0].get('category')).toBe('Shirts');
      const box = screen.getByRole('combobox', { name: 'Category' });
      expect(box).toHaveValue('Shirts');

      await userEvent.clear(box);
      await userEvent.type(box, 'jack');
      expect(within(screen.getByRole('listbox', { name: 'Category' })).getAllByRole('option').map((o) => o.textContent)).toEqual(['Jackets']);
      await userEvent.clear(box);
      await userEvent.type(box, 'zzz');
      expect(await screen.findByText('No matches')).toBeInTheDocument();
    });
  });

  describe('create', () => {
    const fillRequired = async () => {
      // The filter bar also has a "Category" box, so look inside the dialog.
      const form = within(screen.getByRole('dialog'));
      await userEvent.type(form.getByLabelText('Name'), 'Denim Jacket');
      await userEvent.type(form.getByLabelText('SKU'), 'dj-blu-l');
      await userEvent.type(form.getByLabelText('Category'), 'Jackets');
      await userEvent.type(form.getByLabelText('Base price'), '4200.5');
    };

    it('posts the form, then refreshes the list and says it worked', async () => {
      const calls = listReplies([product()]);
      let body: Record<string, unknown> = {};
      server.use(
        http.post('*/api/v1/products', async ({ request }) => {
          body = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({ status: 201, message: 'Created', data: product() }, { status: 201 });
        })
      );
      await openProducts();
      await screen.findByText('Linen Shirt');
      await userEvent.click(screen.getByRole('button', { name: /New product/ }));
      await fillRequired();
      const before = calls.length;
      await userEvent.click(screen.getByRole('button', { name: 'Create product' }));

      expect(await screen.findByText('Product created')).toBeInTheDocument();
      expect(body).toEqual({
        name: 'Denim Jacket',
        sku: 'dj-blu-l',
        barcode: null,
        category: 'Jackets',
        description: null,
        base_price: '4200.5',
        status: 'UPCOMING',
      });
      await waitFor(() => expect(calls.length).toBeGreaterThan(before));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('checks the fields before calling the server', async () => {
      let posted = false;
      listReplies([product()]);
      server.use(
        http.post('*/api/v1/products', () => {
          posted = true;
          return HttpResponse.json({}, { status: 201 });
        })
      );
      await openProducts();
      await screen.findByText('Linen Shirt');
      await userEvent.click(screen.getByRole('button', { name: /New product/ }));
      await userEvent.type(screen.getByLabelText('Base price'), '12.345');
      await userEvent.click(screen.getByRole('button', { name: 'Create product' }));

      expect(await screen.findAllByText('At least 2 characters')).toHaveLength(2); // name, category
      expect(screen.getByText('Enter an amount like 1850 or 1850.50')).toBeInTheDocument();
      expect(posted).toBe(false);
    });

    it('shows the server message for a duplicate SKU and keeps the form open', async () => {
      listReplies([product()]);
      server.use(
        http.post('*/api/v1/products', () =>
          HttpResponse.json({ status: 409, message: 'A product with this SKU already exists' }, { status: 409 })
        )
      );
      await openProducts();
      await screen.findByText('Linen Shirt');
      await userEvent.click(screen.getByRole('button', { name: /New product/ }));
      await fillRequired();
      await userEvent.click(screen.getByRole('button', { name: 'Create product' }));
      expect(await screen.findByText('A product with this SKU already exists')).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('puts a field error from the server on its field', async () => {
      listReplies([product()]);
      server.use(
        http.post('*/api/v1/products', () =>
          HttpResponse.json(
            { status: 400, message: 'Validation error', errors: ['barcode must be 4-40 letters, digits or dashes'] },
            { status: 400 }
          )
        )
      );
      await openProducts();
      await screen.findByText('Linen Shirt');
      await userEvent.click(screen.getByRole('button', { name: /New product/ }));
      await fillRequired();
      await userEvent.click(screen.getByRole('button', { name: 'Create product' }));
      expect(await screen.findByLabelText('Barcode (optional)')).toHaveAccessibleDescription(/barcode must be/);
    });
  });

  it('edits a product: the SKU is locked and only editable fields are sent', async () => {
    listReplies([product()]);
    let body: Record<string, unknown> = {};
    server.use(
      http.patch('*/api/v1/products/linen-shirt', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ status: 200, message: 'Updated', data: product() });
      })
    );
    await openProducts();
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    expect(screen.getByLabelText('SKU')).toBeDisabled();
    expect(screen.getByLabelText('Base price')).toHaveValue('1850.00');
    const price = screen.getByLabelText('Base price');
    await userEvent.clear(price);
    await userEvent.type(price, '1999');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Product updated')).toBeInTheDocument();
    expect(body).toEqual({
      name: 'Linen Shirt',
      barcode: '2000000000012',
      category: 'Shirts',
      description: null,
      base_price: '1999',
    });
  });

  describe('change status', () => {
    it('offers only the moves the rules allow, and warns before discontinuing', async () => {
      listReplies([product({ status: 'ACTIVE' })]);
      let body: Record<string, unknown> = {};
      server.use(
        http.patch('*/api/v1/products/linen-shirt/status', async ({ request }) => {
          body = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({ status: 200, message: 'OK', data: product({ status: 'DISCONTINUED' }) });
        })
      );
      await openProducts();
      await userEvent.click(await screen.findByRole('button', { name: 'Status' }));

      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getAllByRole('radio').map((r) => (r as HTMLInputElement).value)).toEqual([
        'INACTIVE',
        'DISCONTINUED',
      ]);
      const confirm = within(dialog).getByRole('button', { name: 'Change status' });
      expect(confirm).toBeDisabled(); // nothing chosen yet

      await userEvent.click(within(dialog).getByRole('radio', { name: /Discontinued/ }));
      await userEvent.click(within(dialog).getByRole('button', { name: 'Discontinue product' }));
      expect(await screen.findByText(/is now discontinued/)).toBeInTheDocument();
      expect(body).toEqual({ status: 'DISCONTINUED' });
    });

    it('shows the server message when the move is refused', async () => {
      listReplies([product({ status: 'UPCOMING' })]);
      server.use(
        http.patch('*/api/v1/products/linen-shirt/status', () =>
          HttpResponse.json({ status: 409, message: 'Cannot change status right now' }, { status: 409 })
        )
      );
      await openProducts();
      await userEvent.click(await screen.findByRole('button', { name: 'Status' }));
      await userEvent.click(screen.getByRole('radio', { name: /Active/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Change status' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Cannot change status right now');
    });
  });

  it('keeps people without catalog.manage out', async () => {
    signIn(hqSession(['reports.view_all']));
    const router = await openApp('/hq/products');
    expect(await screen.findByText(/do not have access/i)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/forbidden');
  });
});
