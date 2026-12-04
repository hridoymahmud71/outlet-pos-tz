import { Op, Transaction } from 'sequelize';
import { sequelize } from '../config/database.config';
import { ENV_CONFIG } from '../config/env.config';
import { PermissionCode, SYSTEM_ROLE } from '../constants/permissions.constant';
import { SCOPE } from '../constants/status.constant';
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
import {
  buildAssignments,
  buildProducts,
  HQ_USER_DEFS,
  OUTLET_PERMISSIONS,
  OUTLET_ROLE_DEFS,
  outletsFor,
  parseScale,
  RoleDef,
  SCALES,
  ScaleName,
  staffFor,
} from './demoData';

/**
 * Demo data for local testing and the live demo: outlets, catalog, stock, roles and people.
 *
 *   npm run seed:demo                       medium demo; refuses if outlets already exist
 *   npm run seed:demo -- --scale small      small | medium | large (see demoData.ts for the sizes)
 *   npm run seed:demo -- --reset            wipes business data first (keeps permissions + Super Admin role)
 *
 * Every demo user has the password in DEMO_USER_PASSWORD (.env), so one password opens every level.
 * No sales are created here: receipts start at XXX-000001 through the real sale code in seed:demo-sales.
 * Outlets are created in their final status (upcoming, temporarily closed, closed); seed:demo-sales opens
 * the closed ones for a moment while it makes their history. The same scale always gives the same data.
 */

const DEMO_EMAIL_DOMAIN = 'outletpos.test';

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

const chunk = <T>(list: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

export interface SeedDemoOptions {
  scale: ScaleName;
  reset: boolean;
}

export const seedDemo = async ({ scale, reset }: SeedDemoOptions) => {
  const password = process.env.DEMO_USER_PASSWORD ?? '';
  if (password.length < PASSWORD_RULES.MIN_LENGTH) {
    throw new Error(
      `Set DEMO_USER_PASSWORD in backend/.env (at least ${PASSWORD_RULES.MIN_LENGTH} characters).`
    );
  }
  if (reset && ENV_CONFIG.IS_PRODUCTION) {
    throw new Error('--reset is disabled when NODE_ENV=production.');
  }

  const outletDefs = outletsFor(scale);
  const catalog = buildProducts(SCALES[scale].products);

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
      { name, permissions: codes }: RoleDef,
      outletId: number | null,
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

    const createUser = async (
      username: string,
      name: string,
      outletId: number | null,
      roleId: number,
      isActive = true
    ) => {
      const user = await User.create(
        {
          outlet_id: outletId,
          name,
          username,
          email: `${username}@${DEMO_EMAIL_DOMAIN}`,
          password_hash: passwordHash,
          is_active: isActive,
        },
        { transaction }
      );
      await UserRole.create({ user_id: user.id, role_id: roleId, assigned_by: null }, { transaction });
      return user;
    };

    // Head office: one account for each level
    for (const def of HQ_USER_DEFS) {
      const role = def.role ? await createRole(def.role, null) : superAdminRole;
      await createUser(def.username, def.name, null, role.id);
    }

    // Catalog
    const products = await Product.bulkCreate(
      catalog.map((p, index) => ({
        slug: slugify(p.name),
        sku: p.sku,
        barcode: `200000${String(index + 1).padStart(7, '0')}`,
        name: p.name,
        category: p.category,
        description: null,
        base_price: p.basePrice,
        status: p.status,
      })),
      { transaction, returning: true }
    );
    const productIdBySku = new Map(products.map((p) => [p.sku, p.id]));

    // Outlets: counter, roles, stock, people
    let staffCount = 0;
    for (const [index, demo] of outletDefs.entries()) {
      const outlet = await Outlet.create(
        { slug: slugify(demo.name), code: demo.code, name: demo.name, status: demo.status },
        { transaction }
      );
      await OutletReceiptCounter.create({ outlet_id: outlet.id }, { transaction });
      const managerRole = await createRole(
        { name: SYSTEM_ROLE.OUTLET_MANAGER.name, permissions: OUTLET_PERMISSIONS },
        outlet.id,
        true
      );

      const assignments = buildAssignments(demo, catalog, index).map((a) => ({
        ...a,
        productId: productIdBySku.get(a.sku),
      }));
      for (const batch of chunk(assignments, 200)) {
        await OutletProduct.bulkCreate(
          batch.map((a) => ({ outlet_id: outlet.id, product_id: a.productId!, price_override: a.priceOverride ?? null })),
          { transaction }
        );
        await OutletInventory.bulkCreate(
          batch.map((a) => ({ outlet_id: outlet.id, product_id: a.productId!, quantity: a.quantity })),
          { transaction }
        );
      }

      const staff = staffFor(demo);
      const roleFor = new Map<string, Role>([['manager', managerRole]]);
      for (const person of staff) {
        let role = roleFor.get(person.level);
        if (!role) {
          const level = person.level;
          if (level === 'manager') throw new Error('The manager role is created with the outlet');
          const def = level === 'seller' ? { ...OUTLET_ROLE_DEFS.seller, name: demo.sellerRole } : OUTLET_ROLE_DEFS[level];
          role = await createRole(def, outlet.id);
          roleFor.set(person.level, role);
        }
        await createUser(person.username, person.name, outlet.id, role.id, !person.disabled);
        staffCount += 1;
      }
    }

    await transaction.commit();

    const userCount = await User.count({ where: { email: { [Op.like]: `%@${DEMO_EMAIL_DOMAIN}` } } });
    console.log(
      `Demo data ready (${scale}): ${outletDefs.length} outlets, ${catalog.length} products, ` +
        `${userCount} users (${HQ_USER_DEFS.length} head office, ${staffCount} outlet staff). ` +
        `Every user has the DEMO_USER_PASSWORD password; emails are @${DEMO_EMAIL_DOMAIN}.`
    );
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

if (require.main === module) {
  const args = parseArgs(process.argv.slice(2));
  Promise.resolve()
    .then(() => seedDemo({ scale: parseScale(args.scale), reset: args.reset === true }))
    .catch((error) => {
      console.error(`Demo seed failed: ${(error as Error).message}`);
      process.exitCode = 1;
    })
    .finally(() => sequelize.close());
}
