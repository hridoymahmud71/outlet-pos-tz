import { screen, within } from '@testing-library/react';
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
  description: 'Breathable summer shirt',
  base_price: '1850.00',
  status: 'ACTIVE',
  status_changed_at: '2026-02-03T10:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  ...over,
});

const ok = (data: unknown) => HttpResponse.json({ status: 200, message: 'OK', data });

const open = async (item: Product = product()) => {
  server.use(http.get('*/api/v1/products/linen-shirt', () => ok(item)));
  signIn(hqSession(['catalog.manage']));
  return openApp('/hq/products/linen-shirt');
};

describe('HQ product view', () => {
  it('shows every field of the product, including the slug', async () => {
    await open();
    expect(await screen.findByRole('heading', { name: 'Linen Shirt' })).toBeInTheDocument();
    const details = within((await screen.findByText('Slug')).closest('dl')!);
    expect(details.getByText('linen-shirt')).toBeInTheDocument();
    expect(details.getByText('LS-WHT-M')).toBeInTheDocument();
    expect(details.getByText('2000000000012')).toBeInTheDocument();
    expect(details.getByText('Shirts')).toBeInTheDocument();
    expect(details.getByText(/1,850\.00/)).toBeInTheDocument();
    expect(details.getByText('Breathable summer shirt')).toBeInTheDocument();
    expect(document.title).toBe('Linen Shirt · OutletPOS');
  });

  it('says "Not set" for an empty barcode and description', async () => {
    await open(product({ barcode: null, description: null }));
    const details = within((await screen.findByText('Slug')).closest('dl')!);
    expect(details.getAllByText('Not set')).toHaveLength(2);
  });

  it('links back to the list', async () => {
    await open();
    expect(await screen.findByRole('link', { name: /All products/ })).toHaveAttribute('href', '/hq/products');
  });

  it('shows the server message when the product does not exist', async () => {
    server.use(
      http.get('*/api/v1/products/linen-shirt', () =>
        HttpResponse.json({ status: 404, message: 'Product not found' }, { status: 404 })
      )
    );
    signIn(hqSession(['catalog.manage']));
    await openApp('/hq/products/linen-shirt');
    expect(await screen.findByText('Product not found')).toBeInTheDocument();
  });

  it('edits from the view and shows the change', async () => {
    let item = product();
    server.use(
      http.get('*/api/v1/products/linen-shirt', () => ok(item)),
      http.patch('*/api/v1/products/linen-shirt', async ({ request }) => {
        item = { ...item, ...((await request.json()) as Partial<Product>) };
        return ok(item);
      })
    );
    signIn(hqSession(['catalog.manage']));
    await openApp('/hq/products/linen-shirt');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const name = within(screen.getByRole('dialog')).getByLabelText('Name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Linen Shirt Slim');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('heading', { name: 'Linen Shirt Slim' })).toBeInTheDocument();
  });

  it('changes the status from the view', async () => {
    let item = product();
    server.use(
      http.get('*/api/v1/products/linen-shirt', () => ok(item)),
      http.patch('*/api/v1/products/linen-shirt/status', () => {
        item = { ...item, status: 'INACTIVE' };
        return ok(item);
      })
    );
    signIn(hqSession(['catalog.manage']));
    await openApp('/hq/products/linen-shirt');
    await userEvent.click(await screen.findByRole('button', { name: 'Change status' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByLabelText(/^Inactive/));
    await userEvent.click(dialog.getByRole('button', { name: 'Change status' }));
    expect(await screen.findByText('Linen Shirt is now inactive')).toBeInTheDocument();
  });

  it('has no status action once the product is discontinued', async () => {
    await open(product({ status: 'DISCONTINUED' }));
    await screen.findByRole('heading', { name: 'Linen Shirt' });
    expect(screen.queryByRole('button', { name: 'Change status' })).not.toBeInTheDocument();
  });
});
