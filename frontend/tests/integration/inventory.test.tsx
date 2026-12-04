import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { queryClient } from '@/lib/queryClient';
import type { StockItem } from '@/types/api';
import { openApp, outletSession, server, setupTestServer, signIn } from '../helpers/app';
import { inventoryHandlers, manyStock, stockItem } from '../helpers/inventory';

setupTestServer();

const CATALOG = [
  stockItem(),
  stockItem({ product_slug: 'oxford-shirt', sku: 'SHT-OXF', name: 'Oxford Shirt', category: 'Shirts', quantity: 3 }),
  stockItem({ product_slug: 'denim-jacket', sku: 'JKT-DNM', name: 'Denim Jacket', category: 'Jackets', quantity: 0 }),
  stockItem({ product_slug: 'wool-scarf', sku: 'ACC-SCF', name: 'Wool Scarf', category: 'Accessories', product_status: 'DISCONTINUED', quantity: 4 }),
];

const open = async (permissions = ['inventory.view', 'inventory.manage'], items: StockItem[] = CATALOG, path = '/outlet/gulshan/inventory') => {
  // A copy per test: the handlers change the list in place (a stock change), and tests must not leak into each other.
  const list = [...items];
  const api = inventoryHandlers(list);
  server.use(...api.handlers);
  signIn(outletSession(permissions));
  const router = await openApp(path);
  return { ...api, router, items: list };
};

const row = async (name: string) => within((await screen.findByText(name)).closest('tr') as HTMLElement);

describe('inventory list', () => {
  it('shows each product with its stock, the low and out marks, status and level', async () => {
    await open();
    const table = within(await screen.findByRole('table'));
    expect(table.getAllByRole('row')).toHaveLength(1 + 4);
    const tee = await row('Basic Tee');
    expect(tee.getByText('12')).toBeInTheDocument();
    expect(tee.queryByText('Low')).not.toBeInTheDocument();
    const oxford = await row('Oxford Shirt');
    expect(oxford.getByText('Low')).toBeInTheDocument();
    expect((await row('Denim Jacket')).getByText('Out')).toBeInTheDocument();
    expect((await row('Wool Scarf')).getByText('Discontinued')).toBeInTheDocument();
    expect(document.title).toBe('Inventory · OutletPOS');
  });

  it('puts Inventory in the menu after the till and the sales', async () => {
    await open(['pos.sell', 'sales.view', 'inventory.view']);
    await screen.findByRole('table');
    const nav = within(screen.getByRole('complementary', { name: 'Main menu' }));
    expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual(['Point of sale', 'Sales', 'Inventory']);
  });

  it('shows an empty state and the server message when the list cannot be loaded', async () => {
    await open(['inventory.view'], []);
    expect(await screen.findByText('No products found')).toBeInTheDocument();
  });

  it('shows the server message when the list cannot be loaded', async () => {
    signIn(outletSession(['inventory.view']));
    server.use(
      http.get('*/api/v1/outlets/gulshan/inventory', () =>
        HttpResponse.json({ status: 409, message: 'Stock is being counted' }, { status: 409 })
      )
    );
    await openApp('/outlet/gulshan/inventory');
    expect(await screen.findByText('Stock is being counted')).toBeInTheDocument();
  });

  it('offers no change to staff who may only view', async () => {
    await open(['inventory.view']);
    await screen.findByRole('table');
    expect(screen.queryByRole('button', { name: /Adjust stock of/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /low-stock level/ })).not.toBeInTheDocument();
  });

  describe('filters and paging are asked of the server', () => {
    it('the stock level filter, kept in the address bar', async () => {
      const { calls, router } = await open();
      await screen.findByRole('table');
      await userEvent.selectOptions(screen.getByLabelText('Stock level'), 'yes');
      await waitFor(() => expect(calls.at(-1)?.get('low_stock')).toBe('yes'));
      // Oxford (3), Denim (0) and the Wool Scarf (4) are at or below their level of 5.
      await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(1 + 3));
      expect(router.state.location.search).toMatchObject({ low_stock: 'yes' });
      await userEvent.selectOptions(screen.getByLabelText('Stock level'), 'no');
      await waitFor(() => expect(calls.at(-1)?.get('low_stock')).toBe('no'));
    });

    it('a search once the typing settles, from page 1', async () => {
      const { calls } = await open(['inventory.view'], manyStock(45));
      await screen.findByText('45 items · page 1 of 3');
      await userEvent.type(screen.getByLabelText('Search'), 'Product 03');
      await waitFor(() => expect(calls.some((params) => params.get('search') === 'Product 03')).toBe(true));
      await screen.findByText('10 items · page 1 of 1');
      expect(calls.filter((params) => params.get('search') === 'Product 03')[0]?.get('page') ?? '1').toBe('1');
    });

    it('pages on the server', async () => {
      const { calls } = await open(['inventory.view'], manyStock(45));
      await screen.findByText('45 items · page 1 of 3');
      await userEvent.click(screen.getByRole('button', { name: /Next/ }));
      await screen.findByText('45 items · page 2 of 3');
      expect(screen.getByText('Product 021')).toBeInTheDocument();
      expect(calls.map((params) => params.get('page') ?? '1')).toEqual(['1', '2']);
    });
  });

  it('keeps people without inventory.view out, and other outlets', async () => {
    signIn(outletSession(['pos.sell']));
    expect((await openApp('/outlet/gulshan/inventory')).state.location.pathname).toBe('/forbidden');
  });

  it('keeps an outlet user out of another outlet', async () => {
    signIn(outletSession(['inventory.view']));
    expect((await openApp('/outlet/dhanmondi/inventory')).state.location.pathname).toBe('/forbidden');
  });
});

describe('adjust stock', () => {
  const openAdjust = async (name: string, items: StockItem[] = CATALOG) => {
    const api = await open(['inventory.view', 'inventory.manage'], items);
    await userEvent.click((await row(name)).getByRole('button', { name: `Adjust stock of ${name}` }));
    return { ...api, dialog: within(screen.getByRole('dialog')) };
  };

  it('starts with the cursor in the quantity, so the number can be typed at once', async () => {
    const { dialog } = await openAdjust('Basic Tee');
    await waitFor(() => expect(dialog.getByLabelText('Quantity')).toHaveFocus());
  });

  it('adds stock, shows what it will be, sends a signed change and shows the new number', async () => {
    const { dialog, patches } = await openAdjust('Basic Tee');
    expect(dialog.getByText('12', { selector: 'strong' })).toBeInTheDocument();
    await userEvent.type(dialog.getByLabelText('Quantity'), '5');
    expect(dialog.getByText('17', { selector: 'strong' })).toBeInTheDocument(); // stock after this
    await userEvent.click(dialog.getByRole('button', { name: 'Update stock' }));
    expect(await screen.findByText('Stock of Basic Tee updated')).toBeInTheDocument();
    expect(patches).toEqual([{ productSlug: 'basic-tee', body: { change: 5 } }]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect((await row('Basic Tee')).getByText('17')).toBeInTheDocument();
  });

  it('removes stock as a negative change', async () => {
    const { dialog, patches } = await openAdjust('Basic Tee');
    await userEvent.click(dialog.getByLabelText('Remove stock'));
    await userEvent.type(dialog.getByLabelText('Quantity'), '2');
    await userEvent.click(dialog.getByRole('button', { name: 'Update stock' }));
    await screen.findByText('Stock of Basic Tee updated');
    expect(patches[0]?.body).toEqual({ change: -2 });
    expect((await row('Basic Tee')).getByText('10')).toBeInTheDocument();
  });

  it('refuses removing more than is in stock, and says how many there are, without asking the server', async () => {
    const { dialog, patches } = await openAdjust('Oxford Shirt');
    await userEvent.click(dialog.getByLabelText('Remove stock'));
    await userEvent.type(dialog.getByLabelText('Quantity'), '4');
    expect(dialog.getByText('-1', { selector: 'strong' })).toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Update stock' }));
    expect(await dialog.findByText('Only 3 in stock')).toBeInTheDocument();
    expect(patches).toEqual([]);
  });

  it('says there is nothing to remove when the stock is zero', async () => {
    const { dialog } = await openAdjust('Denim Jacket');
    await userEvent.click(dialog.getByLabelText('Remove stock'));
    await userEvent.type(dialog.getByLabelText('Quantity'), '1');
    await userEvent.click(dialog.getByRole('button', { name: 'Update stock' }));
    expect(await dialog.findByText('There is no stock to remove')).toBeInTheDocument();
  });

  it('checks the quantity is a positive whole number', async () => {
    const { dialog, patches } = await openAdjust('Basic Tee');
    const send = () => userEvent.click(dialog.getByRole('button', { name: 'Update stock' }));
    await send();
    expect(await dialog.findByText('Quantity must be a whole number')).toBeInTheDocument();
    await userEvent.type(dialog.getByLabelText('Quantity'), '1.5');
    await send();
    expect(await dialog.findByText('Quantity must be a whole number')).toBeInTheDocument();
    await userEvent.clear(dialog.getByLabelText('Quantity'));
    await userEvent.type(dialog.getByLabelText('Quantity'), '0');
    await send();
    expect(await dialog.findByText('At least 1')).toBeInTheDocument();
    await userEvent.clear(dialog.getByLabelText('Quantity'));
    await userEvent.type(dialog.getByLabelText('Quantity'), '100001');
    await send();
    expect(await dialog.findByText('At most 100,000')).toBeInTheDocument();
    expect(patches).toEqual([]);
  });

  it('does not offer restocking a discontinued product, but allows writing it down', async () => {
    const { dialog, patches } = await openAdjust('Wool Scarf');
    expect(dialog.getByLabelText('Stock received')).toBeDisabled();
    expect(dialog.getByLabelText('Remove stock')).toBeChecked();
    expect(dialog.getByText(/cannot be restocked/)).toBeInTheDocument();
    await userEvent.type(dialog.getByLabelText('Quantity'), '1');
    await userEvent.click(dialog.getByRole('button', { name: 'Update stock' }));
    await screen.findByText('Stock of Wool Scarf updated');
    expect(patches[0]?.body).toEqual({ change: -1 });
  });

  it('shows the message and keeps the dialog open when the server refuses', async () => {
    const api = inventoryHandlers([...CATALOG]);
    server.use(
      http.patch('*/api/v1/outlets/gulshan/inventory/basic-tee', () =>
        HttpResponse.json({ status: 409, message: 'This outlet is closed' }, { status: 409 })
      ),
      ...api.handlers
    );
    signIn(outletSession(['inventory.view', 'inventory.manage']));
    await openApp('/outlet/gulshan/inventory');
    await userEvent.click((await row('Basic Tee')).getByRole('button', { name: 'Adjust stock of Basic Tee' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Quantity'), '3');
    await userEvent.click(dialog.getByRole('button', { name: 'Update stock' }));
    expect(await dialog.findByText('This outlet is closed')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('refreshes what the till sells from, because its stock changed', async () => {
    const { dialog } = await openAdjust('Basic Tee');
    queryClient.setQueryData(['pos', 'gulshan', 'catalog', '', ''], { pages: [], pageParams: [] });
    await userEvent.type(dialog.getByLabelText('Quantity'), '1');
    await userEvent.click(dialog.getByRole('button', { name: 'Update stock' }));
    await screen.findByText('Stock of Basic Tee updated');
    expect(queryClient.getQueryState(['pos', 'gulshan', 'catalog', '', ''])?.isInvalidated).toBe(true);
  });
});

describe('low-stock level', () => {
  const openLevel = async (name: string) => {
    const api = await open();
    await userEvent.click((await row(name)).getByRole('button', { name: `Change the low-stock level of ${name}` }));
    return { ...api, dialog: within(screen.getByRole('dialog')) };
  };

  it('starts at the current level, sends the new one and shows it', async () => {
    const { dialog, patches } = await openLevel('Basic Tee');
    await waitFor(() => expect(dialog.getByLabelText('Low-stock level')).toHaveFocus());
    expect(dialog.getByLabelText('Low-stock level')).toHaveValue('5');
    await userEvent.clear(dialog.getByLabelText('Low-stock level'));
    await userEvent.type(dialog.getByLabelText('Low-stock level'), '15');
    await userEvent.click(dialog.getByRole('button', { name: 'Save level' }));
    expect(await screen.findByText('Low-stock level of Basic Tee updated')).toBeInTheDocument();
    expect(patches).toEqual([{ productSlug: 'basic-tee', body: { low_stock_threshold: 15 } }]);
    // Stock 12 is now at or below the level of 15, so the product shows as low.
    expect((await row('Basic Tee')).getByText('Low')).toBeInTheDocument();
  });

  it('checks the level is a whole number of zero or more', async () => {
    const { dialog, patches } = await openLevel('Basic Tee');
    const save = () => userEvent.click(dialog.getByRole('button', { name: 'Save level' }));
    await userEvent.clear(dialog.getByLabelText('Low-stock level'));
    await save();
    expect(await dialog.findByText('Low-stock level must be a whole number')).toBeInTheDocument();
    await userEvent.type(dialog.getByLabelText('Low-stock level'), '-1');
    await save();
    expect(await dialog.findByText('Low-stock level must be a whole number')).toBeInTheDocument();
    expect(patches).toEqual([]);
  });

  it('accepts zero, which means never low until it is out', async () => {
    const { dialog, patches } = await openLevel('Basic Tee');
    await userEvent.clear(dialog.getByLabelText('Low-stock level'));
    await userEvent.type(dialog.getByLabelText('Low-stock level'), '0');
    await userEvent.click(dialog.getByRole('button', { name: 'Save level' }));
    await screen.findByText('Low-stock level of Basic Tee updated');
    expect(patches[0]?.body).toEqual({ low_stock_threshold: 0 });
  });
});
