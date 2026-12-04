import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { vi } from 'vitest';
import type { OutletAssignment, Sale } from '@/types/api';
import { hqSession, openApp, outletSession, server, setupTestServer, signIn } from '../helpers/app';
import { catalogHandlers } from '../helpers/catalog';

setupTestServer();

const item = (over: Partial<OutletAssignment> = {}): OutletAssignment => ({
  product_slug: 'basic-tee',
  sku: 'TEE-BAS-M',
  barcode: '2000000000001',
  name: 'Basic Tee',
  category: 'T-Shirts',
  description: null,
  product_status: 'ACTIVE',
  base_price: '650.00',
  price_override: null,
  effective_price: '650.00',
  is_active: true,
  quantity: 10,
  low_stock_threshold: 5,
  low_stock: false,
  clearance: false,
  assigned_at: '2026-01-01T00:00:00Z',
  ...over,
});

const CATALOG = [
  item(),
  item({ product_slug: 'oxford-shirt', sku: 'SHT-OXF', barcode: '2000000000002', name: 'Oxford Shirt', category: 'Shirts', effective_price: '1650.00', quantity: 3, low_stock: true }),
  item({ product_slug: 'denim-jacket', sku: 'JKT-DNM', barcode: '2000000000003', name: 'Denim Jacket', category: 'Jackets', effective_price: '3950.00', quantity: 0 }),
  item({ product_slug: 'wool-scarf', sku: 'ACC-SCF', barcode: '2000000000004', name: 'Wool Scarf', category: 'Accessories', effective_price: '750.00', quantity: 2, product_status: 'DISCONTINUED', clearance: true, low_stock: true }),
];

const ok = (data: unknown, status = 200) => HttpResponse.json({ status, message: 'OK', data }, { status });

/** Answers the catalog and its categories like the server (search, category, paging) and records each query. */
const catalogReplies = (items: OutletAssignment[] = CATALOG) => {
  const { handlers, calls } = catalogHandlers(items);
  server.use(...handlers);
  return calls;
};

const sale = (over: Partial<Sale> = {}): Sale => ({
  receipt_no: 1,
  receipt_code: 'GUL-000001',
  status: 'COMPLETED',
  payment_method: 'CASH',
  total_amount: '1300.00',
  created_at: '2026-02-03T10:00:00Z',
  cashier: { username: 'gulshan-cashier', name: 'Gulshan Cashier' },
  voided_at: null,
  voided_by: null,
  void_reason: null,
  items: [{ product_slug: 'basic-tee', sku: 'TEE-BAS-M', name: 'Basic Tee', quantity: 2, unit_price: '650.00', line_total: '1300.00' }],
  ...over,
});

const openPos = async (path = '/outlet/gulshan/pos') => {
  signIn(outletSession());
  return openApp(path);
};

const tile = async (name: string) => screen.findByRole('button', { name: new RegExp(`^${name}`) });
const cart = () => within(screen.getByRole('complementary', { name: 'Cart' }));

describe('point of sale: products', () => {
  it('shows the products with price and stock, and what is low, sold out or on clearance', async () => {
    catalogReplies();
    await openPos();
    expect(await tile('Basic Tee')).toHaveTextContent('10 in stock');
    expect(await tile('Oxford Shirt')).toHaveTextContent('Only 3 left');
    const sold = await tile('Denim Jacket');
    expect(sold).toBeDisabled();
    expect(sold).toHaveTextContent('Out of stock');
    expect(await tile('Wool Scarf')).toHaveTextContent('Clearance');
    expect(document.title).toBe('Point of sale · OutletPOS');
  });

  it('gives every card a picture placeholder that screen readers skip', async () => {
    catalogReplies();
    await openPos();
    const card = await tile('Basic Tee');
    expect(card.querySelector('svg')).not.toBeNull();
    expect(within(card).queryByRole('img')).not.toBeInTheDocument();
    expect(document.querySelectorAll('.pos-tile-image')).toHaveLength(4);
  });

  it('shows on the card how many of that product are in the cart', async () => {
    catalogReplies();
    await openPos();
    await userEvent.click(await tile('Basic Tee'));
    expect(await tile('Basic Tee')).toHaveTextContent('1 in cart');
    await userEvent.click(await tile('Basic Tee'));
    expect(await tile('Basic Tee')).toHaveTextContent('2 in cart');
    expect(await tile('Oxford Shirt')).not.toHaveTextContent('in cart');
  });

  it('filters by category tab', async () => {
    catalogReplies();
    const router = await openPos();
    await tile('Basic Tee');
    await userEvent.click(screen.getByRole('tab', { name: 'Shirts' }));
    expect(screen.queryByRole('button', { name: /^Basic Tee/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Oxford Shirt/ })).toBeInTheDocument();
    expect(router.state.location.search).toMatchObject({ category: 'Shirts' });
  });

  it('searches on the server and keeps the category tabs', async () => {
    const calls = catalogReplies();
    await openPos();
    await tile('Basic Tee');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search products' }), 'oxford');
    await waitFor(() => expect(calls.some((params) => params.get('search') === 'oxford')).toBe(true));
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Basic Tee/ })).not.toBeInTheDocument());
    expect(screen.getByRole('tab', { name: 'Jackets' })).toBeInTheDocument();
  });

  it('adds the product for a scanned barcode and clears the box', async () => {
    catalogReplies();
    await openPos();
    await tile('Basic Tee');
    const box = screen.getByRole('searchbox', { name: 'Search products' });
    await userEvent.type(box, '2000000000002{Enter}');
    await waitFor(() => expect(cart().getByText('Oxford Shirt')).toBeInTheDocument());
    expect(box).toHaveValue('');
  });

  it('explains a code that matches nothing, and keeps the text', async () => {
    catalogReplies();
    await openPos();
    await tile('Basic Tee');
    const box = screen.getByRole('searchbox', { name: 'Search products' });
    await userEvent.type(box, '999999{Enter}');
    expect(await screen.findByText('No product matches "999999"')).toBeInTheDocument();
    expect(box).toHaveValue('999999');
  });

  it('shows an empty state when nothing is on sale at this outlet', async () => {
    catalogReplies([]);
    await openPos();
    expect(await screen.findByText('Nothing to sell yet')).toBeInTheDocument();
  });
});

describe('point of sale: many products', () => {
  /** `count` products named Product 001, 002 ... alternating between two categories. */
  const many = (count: number, extra: OutletAssignment[] = []) => [
    ...Array.from({ length: count }, (_, i) =>
      item({
        product_slug: `product-${String(i + 1).padStart(3, '0')}`,
        sku: `SKU-${i + 1}`,
        barcode: `300000${i + 1}`,
        name: `Product ${String(i + 1).padStart(3, '0')}`,
        category: i % 2 ? 'Odd' : 'Even',
        quantity: 5,
      })
    ),
    ...extra,
  ];
  const tiles = () => document.querySelectorAll('.pos-tile').length;
  const showMore = () => screen.findByRole('button', { name: 'Show more products' });

  afterEach(() => vi.unstubAllGlobals());

  it('asks the server for the first page only and says how many there are in all', async () => {
    const calls = catalogReplies(many(130));
    await openPos();
    await screen.findByRole('button', { name: /^Product 001/ });
    expect(tiles()).toBe(24);
    expect(screen.getByText('Showing 24 of 130')).toBeInTheDocument();
    expect(calls[0].get('page')).toBe('1');
    expect(calls[0].get('limit')).toBe('24');
  });

  it('brings the next page from the server each time it is asked, until every product is shown', async () => {
    const calls = catalogReplies(many(130));
    await openPos();
    await screen.findByText('Showing 24 of 130');
    for (const shown of [48, 72, 96, 120]) {
      await userEvent.click(await showMore());
      await screen.findByText(`Showing ${shown} of 130`);
    }
    await userEvent.click(await showMore());
    await screen.findByText('Showing 130 of 130');
    expect(tiles()).toBe(130);
    expect(screen.queryByRole('button', { name: 'Show more products' })).not.toBeInTheDocument();
    expect(calls.map((params) => params.get('page'))).toEqual(['1', '2', '3', '4', '5', '6']);
    // The last product is past the first hundred, so it was never reachable with a single page of 100.
    expect(screen.getByRole('button', { name: /^Product 130/ })).toBeInTheDocument();
    // Six pages and 130 products on screen: heavy for a test run that has many files going at once.
  }, 30_000);

  it('loads the next page by itself when the end of the list scrolls into view', async () => {
    const watchers: IntersectionObserverCallback[] = [];
    class FakeObserver {
      constructor(callback: IntersectionObserverCallback) {
        watchers.push(callback);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    const calls = catalogReplies(many(60));
    await openPos();
    await screen.findByText('Showing 24 of 60');
    expect(calls).toHaveLength(1);
    act(() => watchers.at(-1)!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    await screen.findByText('Showing 48 of 60');
    expect(calls.map((params) => params.get('page'))).toEqual(['1', '2']);
  });

  it('searches on the server from the first page, without keeping the pages loaded before', async () => {
    const calls = catalogReplies(many(130));
    await openPos();
    await screen.findByText('Showing 24 of 130');
    await userEvent.click(await showMore());
    await screen.findByText('Showing 48 of 130');

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search products' }), 'Product 05');
    await screen.findByText('Showing 10 of 10');
    expect(tiles()).toBe(10);
    const search = calls.filter((params) => params.get('search') === 'Product 05');
    expect(search).toHaveLength(1);
    expect(search[0].get('page')).toBe('1');
  });

  it('filters by category on the server, from the first page', async () => {
    const calls = catalogReplies(many(130));
    await openPos();
    await screen.findByText('Showing 24 of 130');
    await userEvent.click(screen.getByRole('tab', { name: 'Odd' }));
    await screen.findByText('Showing 24 of 65');
    const odd = calls.filter((params) => params.get('category') === 'Odd');
    expect(odd).toHaveLength(1);
    expect(odd[0].get('page')).toBe('1');
    expect(document.querySelectorAll('.pos-tile')[0]).toHaveTextContent('Product 002');
  });

  it('shows a tab for every category, even one that is not among the products loaded so far', async () => {
    catalogReplies(many(130, [item({ product_slug: 'zz', sku: 'ZZ', barcode: null, name: 'Zzz Last', category: 'Socks' })]));
    await openPos();
    await screen.findByText('Showing 24 of 131');
    expect(screen.queryByRole('button', { name: /^Zzz Last/ })).not.toBeInTheDocument(); // not loaded yet
    expect(screen.getByRole('tab', { name: 'Socks' })).toBeInTheDocument(); // but its tab is there
  });

  it('says so when a page cannot be loaded and lets the cashier try again', async () => {
    catalogReplies(many(60));
    // Added after the normal answers, so it is asked first (MSW checks the newest handler first).
    let failed = false;
    server.use(
      http.get('*/api/v1/outlets/gulshan/catalog', ({ request }) => {
        if (new URL(request.url).searchParams.get('page') === '2' && !failed) {
          failed = true;
          return HttpResponse.json({ status: 409, message: 'Nope' }, { status: 409 });
        }
        return undefined;
      })
    );
    await openPos();
    await screen.findByText('Showing 24 of 60');
    await userEvent.click(await showMore());
    expect(await screen.findByText('Could not load more products.')).toBeInTheDocument();
    expect(tiles()).toBe(24);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText('Showing 48 of 60');
  });

  it('says there is nothing for a search that matches no product', async () => {
    catalogReplies(many(30));
    await openPos();
    await screen.findByText('Showing 24 of 30');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search products' }), 'nothing like this');
    expect(await screen.findByText('No products found')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Odd' })).toBeInTheDocument();
  });
});

describe('point of sale: cart', () => {
  it('adds a product, counts up, caps at the stock and totals in cents', async () => {
    catalogReplies();
    await openPos();
    await userEvent.click(await tile('Oxford Shirt'));
    await userEvent.click(await tile('Oxford Shirt'));
    await userEvent.click(await tile('Oxford Shirt'));
    await userEvent.click(await tile('Oxford Shirt')); // stock is 3, so a fourth tap changes nothing
    expect(cart().getByLabelText('Oxford Shirt quantity')).toHaveTextContent('3');
    expect(cart().getByRole('button', { name: 'Increase Oxford Shirt' })).toBeDisabled();
    await userEvent.click(await tile('Basic Tee'));
    expect(cart().getByText(/4,950\.00/)).toBeInTheDocument(); // the Oxford line: 3 x 1,650
    expect(cart().getByText(/5,600\.00/)).toBeInTheDocument(); // the total: 4,950 + 650
  });

  it('changes and removes lines', async () => {
    catalogReplies();
    await openPos();
    await userEvent.click(await tile('Basic Tee'));
    await userEvent.click(cart().getByRole('button', { name: 'Increase Basic Tee' }));
    expect(cart().getByLabelText('Basic Tee quantity')).toHaveTextContent('2');
    await userEvent.click(cart().getByRole('button', { name: 'Decrease Basic Tee' }));
    await userEvent.click(cart().getByRole('button', { name: 'Decrease Basic Tee' }));
    expect(cart().getByText('Tap a product to add it.')).toBeInTheDocument();
    await userEvent.click(await tile('Basic Tee'));
    await userEvent.click(cart().getByRole('button', { name: 'Remove Basic Tee' }));
    expect(cart().getByText('Tap a product to add it.')).toBeInTheDocument();
  });

  it('asks before clearing the cart', async () => {
    catalogReplies();
    await openPos();
    await userEvent.click(await tile('Basic Tee'));
    await userEvent.click(cart().getByRole('button', { name: 'Clear' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(cart().getByText('Basic Tee')).toBeInTheDocument();
    await userEvent.click(cart().getByRole('button', { name: 'Clear' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Clear cart' }));
    expect(cart().getByText('Tap a product to add it.')).toBeInTheDocument();
  });

  it('keeps the cart after a reload of the page', async () => {
    catalogReplies();
    await openPos();
    await userEvent.click(await tile('Basic Tee'));
    expect(cart().getByText('Basic Tee')).toBeInTheDocument();
    // A new render of the app reads the same store, as a refresh reads the saved one.
    document.body.innerHTML = '';
    await openApp('/outlet/gulshan/pos');
    expect(await within(await screen.findByRole('complementary', { name: 'Cart' })).findByText('Basic Tee')).toBeInTheDocument();
  });
});

describe('point of sale: held carts', () => {
  const hold = async () => {
    await userEvent.click(cart().getByRole('button', { name: 'Hold' }));
  };

  it('holds a cart, shows it in the drawer, and resumes it', async () => {
    catalogReplies();
    await openPos();
    await userEvent.click(await tile('Basic Tee'));
    await hold();
    expect(cart().getByText('Tap a product to add it.')).toBeInTheDocument();
    expect(cart().getByRole('button', { name: 'Held (1)' })).toBeInTheDocument();

    await userEvent.click(cart().getByRole('button', { name: 'Held (1)' }));
    const drawer = within(screen.getByRole('dialog', { name: 'Held carts' }));
    expect(drawer.getByText(/1 × Basic Tee/)).toBeInTheDocument();
    await userEvent.click(drawer.getByRole('button', { name: 'Resume cart 1' }));
    expect(cart().getByText('Basic Tee')).toBeInTheDocument();
    expect(cart().getByRole('button', { name: 'Held (0)' })).toBeInTheDocument();
  });

  it('swaps the cart in use into the held list when resuming another', async () => {
    catalogReplies();
    await openPos();
    await userEvent.click(await tile('Basic Tee'));
    await hold();
    await userEvent.click(await tile('Oxford Shirt'));
    await userEvent.click(cart().getByRole('button', { name: 'Held (1)' }));
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Held carts' })).getByRole('button', { name: 'Resume cart 1' }));
    expect(cart().getByText('Basic Tee')).toBeInTheDocument();
    expect(cart().getByRole('button', { name: 'Held (1)' })).toBeInTheDocument();
    await userEvent.click(cart().getByRole('button', { name: 'Held (1)' }));
    expect(within(screen.getByRole('dialog', { name: 'Held carts' })).getByText(/Oxford Shirt/)).toBeInTheDocument();
  });

  it('discards a held cart only after confirming', async () => {
    catalogReplies();
    await openPos();
    await userEvent.click(await tile('Basic Tee'));
    await hold();
    await userEvent.click(cart().getByRole('button', { name: 'Held (1)' }));
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Held carts' })).getByRole('button', { name: 'Discard cart 1' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(cart().getByRole('button', { name: 'Held (0)' })).toBeInTheDocument());
  });

  it('blocks a sixth held cart and says why', async () => {
    catalogReplies();
    await openPos();
    for (let i = 0; i < 5; i += 1) {
      await userEvent.click(await tile('Basic Tee'));
      await hold();
    }
    expect(cart().getByRole('button', { name: 'Held (5)' })).toBeInTheDocument();
    await userEvent.click(await tile('Basic Tee'));
    expect(cart().getByRole('button', { name: 'Hold' })).toBeDisabled();
    expect(cart().getByText(/5 carts are held/)).toBeInTheDocument();
  });
});

describe('point of sale: checkout', () => {
  const sellWith = (handler: Parameters<typeof http.post>[1]) =>
    server.use(http.post('*/api/v1/outlets/gulshan/sales', handler));

  it('sends only slugs and quantities with an idempotency key, then shows the receipt and empties the cart', async () => {
    catalogReplies();
    let body: unknown;
    let key: string | null = null;
    sellWith(async ({ request }) => {
      body = await request.json();
      key = request.headers.get('Idempotency-Key');
      return ok(sale(), 201);
    });
    await openPos();
    await userEvent.click(await tile('Basic Tee'));
    await userEvent.click(await tile('Basic Tee'));
    await userEvent.click(cart().getByText('Card'));
    await userEvent.click(cart().getByRole('button', { name: 'Complete sale' }));

    const dialog = within(await screen.findByRole('dialog', { name: 'Sale GUL-000001' }));
    expect(dialog.getByText('Gulshan')).toBeInTheDocument();
    expect(dialog.getByText('Served by Gulshan Cashier')).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Print' })).toBeInTheDocument();
    expect(body).toEqual({ payment_method: 'CARD', items: [{ product_slug: 'basic-tee', quantity: 2 }] });
    expect(key).toMatch(/^[0-9a-f-]{36}$/);

    await userEvent.click(dialog.getByRole('button', { name: 'New sale' }));
    expect(cart().getByText('Tap a product to add it.')).toBeInTheDocument();
  });

  it('keeps the cart and explains a stock shortage', async () => {
    catalogReplies();
    sellWith(() =>
      HttpResponse.json(
        { status: 409, message: 'Not enough stock', errors: ['basic-tee: requested 2, available 1'] },
        { status: 409 }
      )
    );
    await openPos();
    await userEvent.click(await tile('Basic Tee'));
    await userEvent.click(await tile('Basic Tee'));
    await userEvent.click(cart().getByRole('button', { name: 'Complete sale' }));
    expect(await screen.findByText(/Not enough stock: basic-tee: requested 2, available 1/)).toBeInTheDocument();
    expect(cart().getByText('Basic Tee')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('refreshes the stock after a sale, so the tiles show the new numbers', async () => {
    const stocked = [item({ quantity: 10 })];
    server.use(
      ...catalogHandlers(stocked).handlers,
      http.post('*/api/v1/outlets/gulshan/sales', () => {
        stocked[0] = item({ quantity: 7 });
        return ok(sale(), 201);
      })
    );
    await openPos();
    expect(await tile('Basic Tee')).toHaveTextContent('10 in stock');
    await userEvent.click(await tile('Basic Tee'));
    await userEvent.click(cart().getByRole('button', { name: 'Complete sale' }));
    await screen.findByRole('dialog', { name: 'Sale GUL-000001' });
    await waitFor(() => expect(screen.getByRole('button', { name: /^Basic Tee/ })).toHaveTextContent('7 in stock'));
  });

  it('retries with the same key when the answer was lost, and makes a new key after the cart changes', async () => {
    catalogReplies();
    const keys: (string | null)[] = [];
    let attempt = 0;
    sellWith(({ request }) => {
      keys.push(request.headers.get('Idempotency-Key'));
      attempt += 1;
      return attempt === 1 ? HttpResponse.error() : ok(sale(), 201);
    });
    await openPos();
    await userEvent.click(await tile('Basic Tee'));
    await userEvent.click(cart().getByRole('button', { name: 'Complete sale' }));
    expect(await screen.findByText(/Cannot reach the server/)).toBeInTheDocument();
    await userEvent.click(cart().getByRole('button', { name: 'Complete sale' }));
    await screen.findByRole('dialog', { name: 'Sale GUL-000001' });
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });

  it('makes a new key when the cart changed between attempts', async () => {
    catalogReplies();
    const keys: (string | null)[] = [];
    let attempt = 0;
    sellWith(({ request }) => {
      keys.push(request.headers.get('Idempotency-Key'));
      attempt += 1;
      return attempt === 1 ? HttpResponse.error() : ok(sale(), 201);
    });
    await openPos();
    await userEvent.click(await tile('Basic Tee'));
    await userEvent.click(cart().getByRole('button', { name: 'Complete sale' }));
    await screen.findByText(/Cannot reach the server/);
    await userEvent.click(cart().getByRole('button', { name: 'Increase Basic Tee' }));
    await userEvent.click(cart().getByRole('button', { name: 'Complete sale' }));
    await screen.findByRole('dialog', { name: 'Sale GUL-000001' });
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('does not offer checkout for an empty cart', async () => {
    catalogReplies();
    await openPos();
    await tile('Basic Tee');
    expect(cart().getByRole('button', { name: 'Complete sale' })).toBeDisabled();
  });
});

describe('point of sale: access', () => {
  it('switches checkout off, with a notice, when the outlet is not open', async () => {
    catalogReplies();
    signIn(outletSession(['pos.sell'], { slug: 'gulshan', name: 'Gulshan', status: 'TEMPORARILY_CLOSED' }));
    await openApp('/outlet/gulshan/pos');
    expect(await screen.findByText(/temporarily closed, so sales are switched off/)).toBeInTheDocument();
    await userEvent.click(await tile('Basic Tee'));
    expect(cart().getByRole('button', { name: 'Complete sale' })).toBeDisabled();
  });

  it('keeps people without the sell permission out', async () => {
    signIn(outletSession(['sales.view']));
    const router = await openApp('/outlet/gulshan/pos');
    expect(router.state.location.pathname).toBe('/forbidden');
  });

  it('lets an HQ user in only with the permission to enter outlets', async () => {
    catalogReplies();
    signIn(hqSession(['pos.sell', 'outlets.access']));
    const inside = await openApp('/outlet/gulshan/pos');
    expect(await tile('Basic Tee')).toBeInTheDocument();
    expect(inside.state.location.pathname).toBe('/outlet/gulshan/pos');
  });

  it('keeps an HQ user without that permission out, even with the outlet permissions', async () => {
    signIn(hqSession(['pos.sell', 'sales.view', 'inventory.view']));
    const router = await openApp('/outlet/gulshan/pos');
    expect(router.state.location.pathname).toBe('/forbidden');
  });

  it('keeps an outlet user out of another outlet', async () => {
    signIn(outletSession());
    const router = await openApp('/outlet/dhanmondi/pos');
    expect(router.state.location.pathname).toBe('/forbidden');
  });
});
