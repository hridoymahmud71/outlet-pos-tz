import { Op, Transaction } from 'sequelize';
import { sequelize } from '../config/database.config';
import { ENV_CONFIG } from '../config/env.config';
import {
  OUTLET_PERMISSIONS,
  PERMISSION,
  PermissionCode,
  SYSTEM_ROLE,
} from '../constants/permissions.constant';
import {
  OUTLET_STATUS,
  OutletStatus,
  PRODUCT_STATUS,
  ProductStatus,
  SCOPE,
} from '../constants/status.constant';
import {
  Outlet,
  OutletInventory,
  OutletProduct,
  OutletReceiptCounter,
  Permission,
  Product,
  Role,
  RolePermission,
  User,
  UserRole,
} from '../models';
import { hashPassword, PASSWORD_RULES } from '../utils/password.utils';
import { slugify } from '../utils/slug.utils';
import { parseArgs } from './cli.utils';

/**
 * Demo data for local testing and the live demo.
 *
 *   npm run seed:demo             refuses if outlets already exist
 *   npm run seed:demo -- --reset  wipes business data first (keeps permissions + Super Admin role)
 *
 * All demo users share the password in DEMO_USER_PASSWORD (.env). No sales are created:
 * receipts start at XXX-000001 through the real sale API.
 */

const DEMO_EMAIL_DOMAIN = 'outletpos.test';

interface DemoProduct {
  sku: string;
  name: string;
  category: string;
  basePrice: string;
  status: ProductStatus;
}

const PRODUCTS: DemoProduct[] = [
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

interface DemoAssignment {
  sku: string;
  quantity: number;
  priceOverride?: string;
}

interface DemoOutlet {
  code: string;
  name: string;
  status: OutletStatus;
  assignments: DemoAssignment[];
}

const OUTLETS: DemoOutlet[] = [
  {
    code: 'GUL',
    name: 'Gulshan',
    status: OUTLET_STATUS.ACTIVE,
    assignments: [
      { sku: 'TEE-BAS-M-BLK', quantity: 40 },
      { sku: 'TEE-BAS-L-WHT', quantity: 35 },
      { sku: 'TEE-GRA-M-NVY', quantity: 25 },
      { sku: 'SHT-OXF-M-SKY', quantity: 18 },
      { sku: 'SHT-LIN-L-BEI', quantity: 5 }, // at the low-stock threshold
      { sku: 'JNS-SLM-32-IND', quantity: 20 },
      { sku: 'JNS-STR-34-BLK', quantity: 16 },
      { sku: 'JKT-DNM-M-BLU', quantity: 10 },
      { sku: 'JKT-PUF-L-OLV', quantity: 12 }, // UPCOMING: stock pre-loaded, not sellable yet
      { sku: 'ACC-BLT-34-BRN', quantity: 22 },
      { sku: 'ACC-CAP-BLK', quantity: 0 }, // out of stock
      { sku: 'ACC-SCF-GRY', quantity: 3 }, // DISCONTINUED: clearance until 0
    ],
  },
  {
    code: 'DHN',
    name: 'Dhanmondi',
    status: OUTLET_STATUS.ACTIVE,
    assignments: [
      { sku: 'TEE-BAS-M-BLK', quantity: 30 },
      { sku: 'TEE-BAS-L-WHT', quantity: 28 },
      { sku: 'TEE-GRA-M-NVY', quantity: 15 },
      { sku: 'SHT-OXF-M-SKY', quantity: 12, priceOverride: '1750.00' },
      { sku: 'JNS-SLM-32-IND', quantity: 14, priceOverride: '2550.00' },
      { sku: 'JKT-DNM-M-BLU', quantity: 8 },
      { sku: 'ACC-BLT-34-BRN', quantity: 18 },
      { sku: 'ACC-CAP-BLK', quantity: 20 },
    ],
  },
  {
    code: 'UTR',
    name: 'Uttara',
    status: OUTLET_STATUS.UPCOMING, // being set up: no staff or sales yet
    assignments: [
      { sku: 'TEE-BAS-M-BLK', quantity: 20 },
      { sku: 'SHT-OXF-M-SKY', quantity: 10 },
      { sku: 'JNS-SLM-32-IND', quantity: 10 },
      { sku: 'JKT-DNM-M-BLU', quantity: 6 },
    ],
  },
];

const STAFF_PERMISSIONS: PermissionCode[] = [
  PERMISSION.POS_SELL,
  PERMISSION.SALES_VIEW,
  PERMISSION.CATALOG_VIEW,
  PERMISSION.INVENTORY_VIEW,
];

const BUSINESS_TABLES_IN_DELETE_ORDER = [
  'outlet_daily_product_sales',
  'audit_logs',
  'sale_items',
  'sales',
  'user_tokens',
  'user_roles',
  'outlet_inventory',
  'outlet_receipt_counters',
  'outlet_products',
  'products',
];

const resetBusinessData = async (transaction: Transaction) => {
  for (const table of BUSINESS_TABLES_IN_DELETE_ORDER) {
    await sequelize.query(`DELETE FROM ${table}`, { transaction });
  }
  // Keep the system Super Admin role and its permissions; remove every other role.
  await sequelize.query(
    `DELETE FROM role_permissions WHERE role_id IN
       (SELECT id FROM roles WHERE NOT (slug = :slug AND outlet_id IS NULL))`,
    { replacements: { slug: SYSTEM_ROLE.SUPER_ADMIN.slug }, transaction }
  );
  await sequelize.query(`DELETE FROM roles WHERE NOT (slug = :slug AND outlet_id IS NULL)`, {
    replacements: { slug: SYSTEM_ROLE.SUPER_ADMIN.slug },
    transaction,
  });
  await sequelize.query('DELETE FROM users', { transaction });
  await sequelize.query('DELETE FROM outlets', { transaction });
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const reset = args.reset === true;

  const password = process.env.DEMO_USER_PASSWORD ?? '';
  if (password.length < PASSWORD_RULES.MIN_LENGTH) {
    throw new Error(
      `Set DEMO_USER_PASSWORD in backend/.env (at least ${PASSWORD_RULES.MIN_LENGTH} characters).`
    );
  }
  if (reset && ENV_CONFIG.IS_PRODUCTION) {
    throw new Error('--reset is disabled when NODE_ENV=production.');
  }

  const transaction = await sequelize.transaction();
  try {
    if (reset) {
      await resetBusinessData(transaction);
      console.log('Reset: business data removed (permissions and Super Admin role kept).');
    } else if ((await Outlet.count({ transaction })) > 0) {
      throw new Error('Outlets already exist. Use "npm run seed:demo -- --reset" to wipe and reseed.');
    }

    const permissions = await Permission.findAll({ transaction });
    const permissionId = new Map(permissions.map((p) => [p.code, p.id]));
    const idsFor = (codes: readonly PermissionCode[]) =>
      codes.map((code) => {
        const id = permissionId.get(code);
        if (!id) throw new Error(`Permission ${code} missing. Run "npm run migrate:up".`);
        return id;
      });

    const superAdminRole = await Role.findOne({
      where: { slug: SYSTEM_ROLE.SUPER_ADMIN.slug, outlet_id: null },
      transaction,
    });
    if (!superAdminRole) throw new Error('Super Admin role missing. Run "npm run migrate:up".');

    const passwordHash = await hashPassword(password);

    const createRole = async (
      name: string,
      outletId: number | null,
      codes: readonly PermissionCode[],
      isSystem = false
    ) => {
      const role = await Role.create(
        {
          outlet_id: outletId,
          scope: outletId === null ? SCOPE.HQ : SCOPE.OUTLET,
          name,
          slug: slugify(name),
          is_system: isSystem,
        },
        { transaction }
      );
      await RolePermission.bulkCreate(
        idsFor(codes).map((permission_id) => ({ role_id: role.id, permission_id })),
        { transaction }
      );
      return role;
    };

    const createUser = async (username: string, name: string, outletId: number | null, roleId: number) => {
      const user = await User.create(
        {
          outlet_id: outletId,
          name,
          username,
          email: `${username}@${DEMO_EMAIL_DOMAIN}`,
          password_hash: passwordHash,
        },
        { transaction }
      );
      await UserRole.create({ user_id: user.id, role_id: roleId, assigned_by: null }, { transaction });
      return user;
    };

    // HQ
    const merchandiserRole = await createRole('Merchandiser', null, [
      PERMISSION.CATALOG_MANAGE,
      PERMISSION.CATALOG_ASSIGN,
      PERMISSION.REPORTS_VIEW_ALL,
    ]);
    await createUser('admin', 'HQ Admin', null, superAdminRole.id);
    await createUser('merchandiser', 'HQ Merchandiser', null, merchandiserRole.id);

    // Catalog
    const products = await Product.bulkCreate(
      PRODUCTS.map((p, index) => ({
        slug: slugify(p.name),
        sku: p.sku,
        barcode: `20000000${String(index + 1).padStart(5, '0')}`,
        name: p.name,
        category: p.category,
        description: null,
        base_price: p.basePrice,
        status: p.status,
      })),
      { transaction, returning: true }
    );
    const productIdBySku = new Map(products.map((p) => [p.sku, p.id]));

    // Outlets: counter + system Outlet Manager role, then catalog and stock
    const outlets = new Map<string, Outlet>();
    for (const demo of OUTLETS) {
      const outlet = await Outlet.create(
        { slug: slugify(demo.name), code: demo.code, name: demo.name, status: demo.status },
        { transaction }
      );
      outlets.set(demo.code, outlet);
      await OutletReceiptCounter.create({ outlet_id: outlet.id }, { transaction });
      await createRole(SYSTEM_ROLE.OUTLET_MANAGER.name, outlet.id, OUTLET_PERMISSIONS, true);

      for (const a of demo.assignments) {
        const productId = productIdBySku.get(a.sku);
        if (!productId) throw new Error(`Unknown SKU in demo data: ${a.sku}`);
        await OutletProduct.create(
          { outlet_id: outlet.id, product_id: productId, price_override: a.priceOverride ?? null },
          { transaction }
        );
        await OutletInventory.create(
          { outlet_id: outlet.id, product_id: productId, quantity: a.quantity },
          { transaction }
        );
      }
    }

    // Outlet staff: a manager each, plus differently named roles with the same permissions
    const managerRoleFor = async (outletId: number) => {
      const role = await Role.findOne({
        where: { outlet_id: outletId, slug: SYSTEM_ROLE.OUTLET_MANAGER.slug },
        transaction,
      });
      if (!role) throw new Error('Outlet Manager role missing');
      return role;
    };
    const gulshan = outlets.get('GUL')!;
    const dhanmondi = outlets.get('DHN')!;

    await createUser('gulshan-manager', 'Gulshan Manager', gulshan.id, (await managerRoleFor(gulshan.id)).id);
    const cashierRole = await createRole('Cashier', gulshan.id, STAFF_PERMISSIONS);
    await createUser('gulshan-cashier', 'Gulshan Cashier', gulshan.id, cashierRole.id);

    await createUser('dhanmondi-manager', 'Dhanmondi Manager', dhanmondi.id, (await managerRoleFor(dhanmondi.id)).id);
    const salesmanRole = await createRole('Salesman', dhanmondi.id, STAFF_PERMISSIONS);
    await createUser('dhanmondi-salesman', 'Dhanmondi Salesman', dhanmondi.id, salesmanRole.id);

    await transaction.commit();

    const userCount = await User.count({ where: { email: { [Op.like]: `%@${DEMO_EMAIL_DOMAIN}` } } });
    console.log(
      `Demo data ready: ${OUTLETS.length} outlets, ${PRODUCTS.length} products, ${userCount} users ` +
        `(password from DEMO_USER_PASSWORD, emails @${DEMO_EMAIL_DOMAIN}).`
    );
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

main()
  .catch((error) => {
    console.error(`Demo seed failed: ${(error as Error).message}`);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
