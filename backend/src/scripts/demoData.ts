import {
  OUTLET_PERMISSIONS,
  PERMISSION,
  PermissionCode,
} from '../constants/permissions.constant';
import {
  OUTLET_STATUS,
  OutletStatus,
  PRODUCT_STATUS,
  ProductStatus,
} from '../constants/status.constant';

/**
 * Everything the demo seed scripts agree on: how big a demo is, which outlets, products and people exist,
 * and what each level of user may do. The scripts only read from here, so seed:demo, seed:demo-sales and
 * seed:demo-audit always describe the same world.
 */

// ---------------------------------------------------------------- randomness

/** Small deterministic random number generator: the same seed gives the same demo on every run. */
export const makeRandom = (seed: number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// ---------------------------------------------------------------- scale

export const SCALE_NAMES = ['small', 'medium', 'large'] as const;
export type ScaleName = (typeof SCALE_NAMES)[number];

export interface Scale {
  /** How many outlets of OUTLET_DEFS (from the top) to create. */
  outlets: number;
  products: number;
  /** Days of sales history. */
  days: number;
  /** Multiplies each outlet's average sales per day. */
  busy: number;
}

export const SCALES: Record<ScaleName, Scale> = {
  small: { outlets: 4, products: 60, days: 14, busy: 0.5 },
  medium: { outlets: 8, products: 180, days: 45, busy: 1 },
  large: { outlets: 8, products: 300, days: 90, busy: 1.5 },
};

export const parseScale = (value: unknown): ScaleName => {
  if (value === undefined || value === true) return 'medium';
  if ((SCALE_NAMES as readonly string[]).includes(String(value))) return value as ScaleName;
  throw new Error(`--scale must be one of: ${SCALE_NAMES.join(', ')}`);
};

// ---------------------------------------------------------------- outlets

export interface OutletDef {
  code: string;
  name: string;
  /** Status the outlet ends up in. Closed ones still get sales history, then are closed at the end. */
  status: OutletStatus;
  /** Average sales per day at "medium" scale (0 = never opened). */
  busyness: number;
  /** Every Nth sale is voided. */
  voidEvery: number;
  /** Name of the role for the main seller (and so of their username). */
  sellerRole: 'Cashier' | 'Salesman';
  /** Share of the catalog this outlet stocks. */
  coverage: number;
}

/** In this order: a small demo takes the first four. */
export const OUTLET_DEFS: readonly OutletDef[] = [
  { code: 'GUL', name: 'Gulshan', status: OUTLET_STATUS.ACTIVE, busyness: 22, voidEvery: 17, sellerRole: 'Cashier', coverage: 0.85 },
  { code: 'DHN', name: 'Dhanmondi', status: OUTLET_STATUS.ACTIVE, busyness: 16, voidEvery: 13, sellerRole: 'Salesman', coverage: 0.7 },
  { code: 'BAN', name: 'Banani', status: OUTLET_STATUS.ACTIVE, busyness: 14, voidEvery: 19, sellerRole: 'Cashier', coverage: 0.7 },
  // Being set up: stocked, but no staff and no sales yet.
  { code: 'UTR', name: 'Uttara', status: OUTLET_STATUS.UPCOMING, busyness: 0, voidEvery: 1, sellerRole: 'Cashier', coverage: 0.4 },
  { code: 'MIR', name: 'Mirpur', status: OUTLET_STATUS.ACTIVE, busyness: 12, voidEvery: 15, sellerRole: 'Cashier', coverage: 0.6 },
  { code: 'BSH', name: 'Bashundhara', status: OUTLET_STATUS.ACTIVE, busyness: 10, voidEvery: 21, sellerRole: 'Salesman', coverage: 0.55 },
  { code: 'MOT', name: 'Motijheel', status: OUTLET_STATUS.TEMPORARILY_CLOSED, busyness: 9, voidEvery: 16, sellerRole: 'Cashier', coverage: 0.5 },
  { code: 'MHP', name: 'Mohammadpur', status: OUTLET_STATUS.CLOSED, busyness: 7, voidEvery: 14, sellerRole: 'Cashier', coverage: 0.45 },
];

export const outletsFor = (scale: ScaleName): OutletDef[] => OUTLET_DEFS.slice(0, SCALES[scale].outlets);

export const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// ---------------------------------------------------------------- products

export interface DemoProduct {
  sku: string;
  name: string;
  category: string;
  basePrice: string;
  status: ProductStatus;
}

/** The first products never change between scales, so a small demo is a slice of a large one. */
const CORE_PRODUCTS: DemoProduct[] = [
  { sku: 'TEE-BAS-M-BLK', name: 'Basic Tee M Black', category: 'T-Shirts', basePrice: '650.00', status: PRODUCT_STATUS.ACTIVE },
  { sku: 'TEE-BAS-L-WHT', name: 'Basic Tee L White', category: 'T-Shirts', basePrice: '650.00', status: PRODUCT_STATUS.ACTIVE },
  { sku: 'TEE-GRA-M-NVY', name: 'Graphic Tee M Navy', category: 'T-Shirts', basePrice: '850.00', status: PRODUCT_STATUS.ACTIVE },
  { sku: 'SHT-OXF-M-SKY', name: 'Oxford Shirt M Sky Blue', category: 'Shirts', basePrice: '1650.00', status: PRODUCT_STATUS.ACTIVE },
  { sku: 'SHT-LIN-L-BEI', name: 'Linen Shirt L Beige', category: 'Shirts', basePrice: '1950.00', status: PRODUCT_STATUS.ACTIVE },
  { sku: 'JNS-SLM-32-IND', name: 'Slim Jeans 32 Indigo', category: 'Jeans', basePrice: '2450.00', status: PRODUCT_STATUS.ACTIVE },
  { sku: 'JNS-STR-34-BLK', name: 'Straight Jeans 34 Black', category: 'Jeans', basePrice: '2350.00', status: PRODUCT_STATUS.ACTIVE },
  { sku: 'JKT-DNM-M-BLU', name: 'Denim Jacket M Blue', category: 'Jackets', basePrice: '3950.00', status: PRODUCT_STATUS.ACTIVE },
  { sku: 'JKT-PUF-L-OLV', name: 'Puffer Jacket L Olive', category: 'Jackets', basePrice: '5450.00', status: PRODUCT_STATUS.UPCOMING },
  { sku: 'ACC-BLT-34-BRN', name: 'Leather Belt 34 Brown', category: 'Accessories', basePrice: '950.00', status: PRODUCT_STATUS.ACTIVE },
  { sku: 'ACC-CAP-BLK', name: 'Canvas Cap Black', category: 'Accessories', basePrice: '550.00', status: PRODUCT_STATUS.ACTIVE },
  { sku: 'ACC-SCF-GRY', name: 'Wool Scarf Grey', category: 'Accessories', basePrice: '750.00', status: PRODUCT_STATUS.DISCONTINUED },
];

type Color = readonly [name: string, code: string];
const LETTER_SIZES = ['S', 'M', 'L', 'XL'];
const WAIST_SIZES = ['30', '32', '34', '36'];
const PANJABI_SIZES = ['38', '40', '42', '44'];
const NONE: string[] = [];

const COLORS: Record<string, Color[]> = {
  basic: [['Black', 'BLK'], ['White', 'WHT'], ['Navy', 'NVY'], ['Grey', 'GRY'], ['Maroon', 'MRN'], ['Olive', 'OLV']],
  denim: [['Indigo', 'IND'], ['Black', 'BLK'], ['Light Blue', 'LBL'], ['Grey', 'GRY']],
  shirt: [['White', 'WHT'], ['Sky Blue', 'SKY'], ['Beige', 'BEI'], ['Navy', 'NVY'], ['Pink', 'PNK']],
  ethnic: [['Cream', 'CRM'], ['Maroon', 'MRN'], ['Green', 'GRN'], ['Black', 'BLK'], ['Mustard', 'MST']],
  leather: [['Black', 'BLK'], ['Brown', 'BRN'], ['Tan', 'TAN']],
};

interface ProductType {
  name: string;
  prefix: string;
  category: string;
  sizes: string[];
  colors: Color[];
  /** Lowest and highest base price. */
  price: [number, number];
}

const PRODUCT_TYPES: ProductType[] = [
  { name: 'Basic Tee', prefix: 'TEE-BAS', category: 'T-Shirts', sizes: LETTER_SIZES, colors: COLORS.basic, price: [550, 750] },
  { name: 'Graphic Tee', prefix: 'TEE-GRA', category: 'T-Shirts', sizes: LETTER_SIZES, colors: COLORS.basic, price: [750, 1050] },
  { name: 'Polo Shirt', prefix: 'TEE-POL', category: 'T-Shirts', sizes: LETTER_SIZES, colors: COLORS.basic, price: [950, 1350] },
  { name: 'Oxford Shirt', prefix: 'SHT-OXF', category: 'Shirts', sizes: LETTER_SIZES, colors: COLORS.shirt, price: [1450, 1850] },
  { name: 'Linen Shirt', prefix: 'SHT-LIN', category: 'Shirts', sizes: LETTER_SIZES, colors: COLORS.shirt, price: [1750, 2250] },
  { name: 'Check Shirt', prefix: 'SHT-CHK', category: 'Shirts', sizes: LETTER_SIZES, colors: COLORS.shirt, price: [1350, 1750] },
  { name: 'Slim Jeans', prefix: 'JNS-SLM', category: 'Jeans', sizes: WAIST_SIZES, colors: COLORS.denim, price: [2250, 2750] },
  { name: 'Straight Jeans', prefix: 'JNS-STR', category: 'Jeans', sizes: WAIST_SIZES, colors: COLORS.denim, price: [2150, 2650] },
  { name: 'Relaxed Jeans', prefix: 'JNS-REL', category: 'Jeans', sizes: WAIST_SIZES, colors: COLORS.denim, price: [2350, 2850] },
  { name: 'Chino Trousers', prefix: 'TRS-CHN', category: 'Trousers', sizes: WAIST_SIZES, colors: COLORS.shirt, price: [1850, 2350] },
  { name: 'Formal Trousers', prefix: 'TRS-FRM', category: 'Trousers', sizes: WAIST_SIZES, colors: COLORS.basic, price: [2050, 2650] },
  { name: 'Denim Jacket', prefix: 'JKT-DNM', category: 'Jackets', sizes: LETTER_SIZES, colors: COLORS.denim, price: [3650, 4350] },
  { name: 'Puffer Jacket', prefix: 'JKT-PUF', category: 'Jackets', sizes: LETTER_SIZES, colors: COLORS.basic, price: [4950, 6250] },
  { name: 'Hoodie', prefix: 'HOD-STD', category: 'Hoodies', sizes: LETTER_SIZES, colors: COLORS.basic, price: [1650, 2250] },
  { name: 'Zip Hoodie', prefix: 'HOD-ZIP', category: 'Hoodies', sizes: LETTER_SIZES, colors: COLORS.basic, price: [1950, 2650] },
  { name: 'Cotton Panjabi', prefix: 'PNJ-COT', category: 'Panjabi', sizes: PANJABI_SIZES, colors: COLORS.ethnic, price: [1850, 2650] },
  { name: 'Embroidered Panjabi', prefix: 'PNJ-EMB', category: 'Panjabi', sizes: PANJABI_SIZES, colors: COLORS.ethnic, price: [2950, 4250] },
  { name: 'Leather Belt', prefix: 'ACC-BLT', category: 'Accessories', sizes: NONE, colors: COLORS.leather, price: [850, 1250] },
  { name: 'Leather Wallet', prefix: 'ACC-WLT', category: 'Accessories', sizes: NONE, colors: COLORS.leather, price: [950, 1650] },
  { name: 'Canvas Cap', prefix: 'ACC-CAP', category: 'Accessories', sizes: NONE, colors: COLORS.basic, price: [450, 650] },
  { name: 'Cotton Socks', prefix: 'ACC-SOC', category: 'Accessories', sizes: NONE, colors: COLORS.basic, price: [150, 350] },
];

const roundTo = (value: number, step: number) => Math.round(value / step) * step;
const money = (value: number) => `${value}.00`;

/**
 * The catalog: the core products first, then generated ones (type x size x colour, picked in a fixed shuffled
 * order) up to the wanted count. Mostly active, with some upcoming and discontinued.
 */
export const buildProducts = (count: number): DemoProduct[] => {
  const random = makeRandom(7);
  const combos: DemoProduct[] = [];
  const taken = new Set(CORE_PRODUCTS.map((p) => p.sku));

  for (const type of PRODUCT_TYPES) {
    for (const [colorName, colorCode] of type.colors) {
      for (const size of type.sizes.length ? type.sizes : [null]) {
        const sku = [type.prefix, size, colorCode].filter(Boolean).join('-');
        if (taken.has(sku)) continue;
        taken.add(sku);
        const [low, high] = type.price;
        const roll = random();
        combos.push({
          sku,
          name: [type.name, size, colorName].filter(Boolean).join(' '),
          category: type.category,
          basePrice: money(roundTo(low + random() * (high - low), 50)),
          status:
            roll < 0.07
              ? PRODUCT_STATUS.UPCOMING
              : roll < 0.15
                ? PRODUCT_STATUS.DISCONTINUED
                : PRODUCT_STATUS.ACTIVE,
        });
      }
    }
  }

  // Fisher-Yates with the fixed generator, so the pick is spread over all types but the same every run.
  for (let i = combos.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [combos[i], combos[j]] = [combos[j], combos[i]];
  }
  return [...CORE_PRODUCTS, ...combos].slice(0, Math.max(count, 1));
};

// ---------------------------------------------------------------- stock

export interface DemoAssignment {
  sku: string;
  quantity: number;
  priceOverride?: string;
}

/**
 * What one outlet stocks: its share of the catalog, with a spread of stock levels (some out of stock, some
 * low, most healthy) and a few local prices. Discontinued products have little left, upcoming ones are
 * pre-loaded.
 */
export const buildAssignments = (outlet: OutletDef, products: DemoProduct[], index: number): DemoAssignment[] => {
  const random = makeRandom(1000 + index);
  const result: DemoAssignment[] = [];
  for (const product of products) {
    if (random() > outlet.coverage) continue;
    const roll = random();
    let quantity: number;
    if (product.status === PRODUCT_STATUS.DISCONTINUED) quantity = Math.floor(random() * 7);
    else if (product.status === PRODUCT_STATUS.UPCOMING) quantity = 10 + Math.floor(random() * 21);
    else if (roll < 0.07) quantity = 0;
    else if (roll < 0.2) quantity = 1 + Math.floor(random() * 5);
    else quantity = 8 + Math.floor(random() * 73);

    const assignment: DemoAssignment = { sku: product.sku, quantity };
    if (random() < 0.1 && product.status !== PRODUCT_STATUS.UPCOMING) {
      const base = Number(product.basePrice);
      const factor = random() < 0.5 ? 0.9 : 1.08;
      assignment.priceOverride = money(roundTo(base * factor, 50));
    }
    result.push(assignment);
  }
  return result;
};

// ---------------------------------------------------------------- people

export interface RoleDef {
  name: string;
  permissions: readonly PermissionCode[];
}

/** Levels of outlet staff, from everything to read-only. The manager role is the system "Outlet Manager". */
const P = PERMISSION;
export const OUTLET_ROLE_DEFS = {
  assistant: {
    name: 'Assistant Manager',
    permissions: [P.POS_SELL, P.SALES_VIEW, P.SALES_VOID, P.CATALOG_VIEW, P.INVENTORY_VIEW, P.INVENTORY_MANAGE, P.OUTLET_REPORTS_VIEW, P.OUTLET_AUDIT_VIEW],
  },
  seller: { name: 'Seller', permissions: [P.POS_SELL, P.SALES_VIEW, P.CATALOG_VIEW, P.INVENTORY_VIEW] },
  stock: { name: 'Stock Keeper', permissions: [P.CATALOG_VIEW, P.INVENTORY_VIEW, P.INVENTORY_MANAGE] },
  viewer: {
    name: 'Viewer',
    permissions: [P.SALES_VIEW, P.CATALOG_VIEW, P.INVENTORY_VIEW, P.OUTLET_REPORTS_VIEW, P.OUTLET_AUDIT_VIEW],
  },
} as const satisfies Record<string, RoleDef>;

export interface StaffDef {
  username: string;
  name: string;
  /** 'manager' uses the system role; the others are keys of OUTLET_ROLE_DEFS, or the seller role named by the outlet. */
  level: 'manager' | 'assistant' | 'seller' | 'stock' | 'viewer';
  /** Created but switched off, to test disabled accounts. */
  disabled?: boolean;
}

export const usernameOf = (outlet: OutletDef, level: StaffDef['level'] | 'former') => {
  const slug = slugOf(outlet.name);
  return level === 'seller' ? `${slug}-${outlet.sellerRole.toLowerCase()}` : `${slug}-${level}`;
};

/** People of one outlet. Upcoming outlets have none; closed ones keep just the people their history needs. */
export const staffFor = (outlet: OutletDef): StaffDef[] => {
  if (outlet.status === OUTLET_STATUS.UPCOMING) return [];
  const label = (level: string) => `${outlet.name} ${level}`;
  const base: StaffDef[] = [
    { username: usernameOf(outlet, 'manager'), name: label('Manager'), level: 'manager' },
    { username: usernameOf(outlet, 'assistant'), name: label('Assistant Manager'), level: 'assistant' },
    { username: usernameOf(outlet, 'seller'), name: label(outlet.sellerRole), level: 'seller' },
  ];
  if (outlet.status !== OUTLET_STATUS.ACTIVE) return base;
  const full: StaffDef[] = [
    ...base,
    { username: usernameOf(outlet, 'stock'), name: label('Stock Keeper'), level: 'stock' },
    { username: usernameOf(outlet, 'viewer'), name: label('Viewer'), level: 'viewer' },
  ];
  // A couple of outlets also have someone who left: an account that exists but cannot sign in.
  if (outlet.code === 'GUL' || outlet.code === 'BAN') {
    full.push({
      username: `${slugOf(outlet.name)}-former`,
      name: label('Former Cashier'),
      level: 'seller',
      disabled: true,
    });
  }
  return full;
};

export interface HqUserDef {
  username: string;
  name: string;
  /** null = the system Super Admin role. */
  role: RoleDef | null;
  /** What the account is for, shown in the summary. */
  about: string;
}

/** Head office levels, from everything to a single report. */
export const HQ_USER_DEFS: readonly HqUserDef[] = [
  { username: 'admin', name: 'HQ Admin', role: null, about: 'Everything, including entering any outlet' },
  {
    username: 'merchandiser',
    name: 'HQ Merchandiser',
    role: { name: 'Merchandiser', permissions: [P.CATALOG_MANAGE, P.CATALOG_ASSIGN, P.REPORTS_VIEW_ALL] },
    about: 'Catalog, assignment and reports; cannot enter outlets',
  },
  {
    username: 'hq-supervisor',
    name: 'HQ Regional Supervisor',
    role: {
      name: 'Regional Supervisor',
      permissions: [
        P.OUTLETS_MANAGE,
        P.OUTLETS_ACCESS,
        P.REPORTS_VIEW_ALL,
        P.SALES_VIEW,
        P.CATALOG_VIEW,
        P.INVENTORY_VIEW,
        P.INVENTORY_MANAGE,
        P.OUTLET_REPORTS_VIEW,
        P.OUTLET_AUDIT_VIEW,
      ],
    },
    about: 'Manages outlets and can enter any outlet to adjust stock and view sales; cannot sell or void',
  },
  {
    username: 'hq-coordinator',
    name: 'HQ Outlet Coordinator',
    role: { name: 'Outlet Coordinator', permissions: [P.OUTLETS_MANAGE, P.CATALOG_ASSIGN, P.REPORTS_VIEW_ALL] },
    about: 'Opens, closes and stocks outlets; cannot enter them',
  },
  {
    username: 'hq-auditor',
    name: 'HQ Auditor',
    role: { name: 'Auditor', permissions: [P.AUDIT_VIEW_ALL, P.REPORTS_VIEW_ALL] },
    about: 'Reads the audit log and reports only',
  },
  {
    username: 'hq-analyst',
    name: 'HQ Report Analyst',
    role: { name: 'Report Analyst', permissions: [P.REPORTS_VIEW_ALL] },
    about: 'Reports only',
  },
  {
    username: 'hq-staffadmin',
    name: 'HQ Staff Admin',
    role: { name: 'Staff Admin', permissions: [P.HQ_USERS_MANAGE, P.HQ_ROLES_MANAGE] },
    about: 'Manages head office users and roles only',
  },
];

export { OUTLET_PERMISSIONS };
