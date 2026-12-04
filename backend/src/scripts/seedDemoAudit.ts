import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/database.config';
import { EVENT } from '../events/eventTypes';
import { AuditLog } from '../models';
import { parseArgs } from './cli.utils';
import { DemoAuditLine, writeDemoAudit } from './demoAudit';

/**
 * Audit lines for the demo data that is already in the database, so the audit log is not empty.
 *
 *   npm run seed:demo-audit            refuses if the audit log already has lines
 *   npm run seed:demo-audit -- --force adds the lines anyway (they would be duplicates)
 *
 * The seed scripts write straight to the database, so the web API never fired the events that
 * make audit lines. This reads what exists (outlets, products, roles, users, assignments, sales,
 * voids) and records the line each one would have produced, dated when the thing was created.
 * It changes nothing else, so it is safe to run on top of `seed:demo` and `seed:demo-sales`.
 * Demo and development databases only.
 */

type Row = Record<string, unknown>;
const query = <T extends Row>(sql: string) => sequelize.query<T>(sql, { type: QueryTypes.SELECT });
const when = (value: unknown) => new Date(String(value));

export const seedDemoAudit = async ({ force }: { force: boolean }) => {
  if (!force && (await AuditLog.count()) > 0) {
    throw new Error('The audit log already has lines. Use --force to add them anyway.');
  }

  const admin = (await query<{ id: number }>("SELECT id FROM users WHERE username = 'admin'"))[0];
  if (!admin) throw new Error('Demo user "admin" not found. Run: npm run seed:demo');
  const adminId = admin.id;
  const lines: DemoAuditLine[] = [];

  for (const outlet of await query<{ id: number; slug: string; code: string; name: string; status: string; created_at: string }>(
    'SELECT id, slug, code, name, status, created_at FROM outlets'
  )) {
    lines.push({
      at: when(outlet.created_at),
      type: EVENT.OUTLET_CREATED,
      actorUserId: adminId,
      outletId: outlet.id,
      entityType: 'outlet',
      entityId: outlet.slug,
      payload: { name: outlet.name, code: outlet.code, status: outlet.status },
    });
  }

  for (const product of await query<{ slug: string; sku: string; name: string; base_price: string; status: string; created_at: string }>(
    'SELECT slug, sku, name, base_price, status, created_at FROM products'
  )) {
    lines.push({
      at: when(product.created_at),
      type: EVENT.PRODUCT_CREATED,
      actorUserId: adminId,
      outletId: null,
      entityType: 'product',
      entityId: product.slug,
      payload: { sku: product.sku, name: product.name, base_price: product.base_price, status: product.status },
    });
  }

  // Custom roles only: an outlet's Manager role is made with the outlet, not by a role request.
  for (const role of await query<{ slug: string; name: string; outlet_id: number | null; created_at: string; permissions: string[] }>(
    `SELECT r.slug, r.name, r.outlet_id, r.created_at,
            COALESCE(array_agg(p.code ORDER BY p.code) FILTER (WHERE p.code IS NOT NULL), '{}') AS permissions
       FROM roles r
       LEFT JOIN role_permissions rp ON rp.role_id = r.id
       LEFT JOIN permissions p ON p.id = rp.permission_id
      WHERE NOT r.is_system
      GROUP BY r.id`
  )) {
    lines.push({
      at: when(role.created_at),
      type: EVENT.ROLE_CREATED,
      actorUserId: adminId,
      outletId: role.outlet_id,
      entityType: 'role',
      entityId: role.slug,
      payload: { name: role.name, permissions: role.permissions },
    });
  }

  for (const user of await query<{
    username: string;
    name: string;
    outlet_id: number | null;
    created_at: string;
    roles: string[];
    is_manager: boolean;
    outlet_slug: string | null;
  }>(
    `SELECT u.username, u.name, u.outlet_id, u.created_at, o.slug AS outlet_slug,
            COALESCE(array_agg(r.slug ORDER BY r.slug) FILTER (WHERE r.slug IS NOT NULL), '{}') AS roles,
            COALESCE(bool_or(r.is_system AND r.outlet_id IS NOT NULL), false) AS is_manager
       FROM users u
       LEFT JOIN outlets o ON o.id = u.outlet_id
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
      GROUP BY u.id, o.slug`
  )) {
    const created = when(user.created_at);
    if (user.is_manager) {
      // Appointed first, as the outlet flow does it, one second before the account line.
      lines.push({
        at: new Date(created.getTime() - 1000),
        type: EVENT.OUTLET_MANAGER_APPOINTED,
        actorUserId: adminId,
        outletId: user.outlet_id,
        entityType: 'user',
        entityId: user.username,
        payload: { outlet: user.outlet_slug },
      });
    }
    lines.push({
      at: created,
      type: EVENT.USER_CREATED,
      actorUserId: adminId,
      outletId: user.outlet_id,
      entityType: 'user',
      entityId: user.username,
      payload: { name: user.name, roles: user.roles },
    });
  }

  for (const assignment of await query<{
    outlet_id: number;
    product_slug: string;
    price_override: string | null;
    effective_price: string;
    is_active: boolean;
    assigned_at: string;
  }>(
    `SELECT op.outlet_id, p.slug AS product_slug, op.price_override,
            COALESCE(op.price_override, p.base_price) AS effective_price, op.is_active, op.assigned_at
       FROM outlet_products op JOIN products p ON p.id = op.product_id`
  )) {
    lines.push({
      at: when(assignment.assigned_at),
      type: EVENT.OUTLET_PRODUCT_ASSIGNED,
      actorUserId: adminId,
      outletId: assignment.outlet_id,
      entityType: 'product',
      entityId: assignment.product_slug,
      payload: {
        price_override: assignment.price_override,
        effective_price: assignment.effective_price,
        is_active: assignment.is_active,
      },
    });
  }

  type SaleItem = { product_slug: string; quantity: number; unit_price: string };
  for (const sale of await query<{
    outlet_id: number;
    receipt_no: number;
    receipt_code: string;
    total_amount: string;
    payment_method: string;
    created_by: number;
    created_at: string;
    voided_at: string | null;
    voided_by: number | null;
    void_reason: string | null;
    items: SaleItem[];
  }>(
    `SELECT s.outlet_id, s.receipt_no, s.receipt_code, s.total_amount, s.payment_method, s.created_by,
            s.created_at, s.voided_at, s.voided_by, s.void_reason,
            COALESCE(json_agg(json_build_object(
              'product_slug', p.slug, 'quantity', si.quantity, 'unit_price', si.unit_price)
              ORDER BY si.id), '[]') AS items
       FROM sales s
       JOIN sale_items si ON si.sale_id = s.id
       JOIN products p ON p.id = si.product_id
      GROUP BY s.id`
  )) {
    const soldAt = when(sale.created_at).toISOString();
    lines.push({
      at: when(sale.created_at),
      type: EVENT.SALE_COMPLETED,
      actorUserId: sale.created_by,
      outletId: sale.outlet_id,
      entityType: 'sale',
      entityId: sale.receipt_code,
      payload: {
        receipt_no: sale.receipt_no,
        total_amount: sale.total_amount,
        payment_method: sale.payment_method,
        sold_at: soldAt,
        items: sale.items,
      },
    });
    if (sale.voided_at) {
      lines.push({
        at: when(sale.voided_at),
        type: EVENT.SALE_VOIDED,
        actorUserId: sale.voided_by,
        outletId: sale.outlet_id,
        entityType: 'sale',
        entityId: sale.receipt_code,
        payload: {
          receipt_no: sale.receipt_no,
          total_amount: sale.total_amount,
          reason: sale.void_reason,
          sold_at: soldAt,
          items: sale.items.map(({ product_slug, quantity }) => ({ product_slug, quantity })),
        },
      });
    }
  }

  // The audit list shows the newest id first, so write oldest first: id order then follows time.
  lines.sort((a, b) => a.at.getTime() - b.at.getTime());
  const written = await writeDemoAudit(lines);
  console.log(`Wrote ${written} audit lines for the existing demo data.`);
};

if (require.main === module) {
  const args = parseArgs(process.argv.slice(2));
  seedDemoAudit({ force: args.force === true })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    })
    .finally(() => sequelize.close());
}
