import { QueryTypes, Transaction } from 'sequelize';
import { sequelize } from '../../config/database.config';
import { ENV_CONFIG } from '../../config/env.config';

class ReportsRepository {
  /**
   * Recomputes one outlet-day of the read model from the sales table. It replaces the
   * rows instead of adding to them, so running it twice (or after a void) always gives
   * the same answer. The advisory lock makes two recomputes of the same outlet-day run
   * one after the other, so the later one sees every committed sale.
   */
  async recomputeDay(outletId: number, day: string) {
    await sequelize.transaction(async (transaction: Transaction) => {
      await sequelize.query(
        'SELECT pg_advisory_xact_lock(:outletId::int, hashtext(:day))',
        {
          replacements: { outletId, day },
          type: QueryTypes.SELECT,
          transaction,
        }
      );
      await sequelize.query(
        `WITH fresh AS (
           SELECT si.product_id, SUM(si.quantity)::int AS quantity, SUM(si.line_total) AS revenue
             FROM sales s JOIN sale_items si ON si.sale_id = s.id
            WHERE s.outlet_id = :outletId AND s.status = 'COMPLETED'
              AND (s.created_at AT TIME ZONE :tz)::date = :day::date
            GROUP BY si.product_id
         ), upsert AS (
           INSERT INTO outlet_daily_product_sales
                  (outlet_id, sales_date, product_id, quantity, revenue, updated_at)
           SELECT :outletId, :day::date, product_id, quantity, revenue, now() FROM fresh
           ON CONFLICT (outlet_id, sales_date, product_id)
           DO UPDATE SET quantity = EXCLUDED.quantity, revenue = EXCLUDED.revenue,
                         updated_at = now()
         )
         DELETE FROM outlet_daily_product_sales d
          WHERE d.outlet_id = :outletId AND d.sales_date = :day::date
            AND d.product_id NOT IN (SELECT product_id FROM fresh)`,
        {
          replacements: { outletId, day, tz: ENV_CONFIG.BUSINESS_TZ },
          transaction,
        }
      );
    });
  }

  /** Revenue and units per outlet; outlets without sales show 0. */
  revenueByOutlet(from: string, to: string) {
    return sequelize.query<{ slug: string; name: string; revenue: string; units: number }>(
      `SELECT o.slug, o.name, COALESCE(SUM(d.revenue), 0) AS revenue,
              COALESCE(SUM(d.quantity), 0)::int AS units
         FROM outlets o
         LEFT JOIN outlet_daily_product_sales d
                ON d.outlet_id = o.id AND d.sales_date BETWEEN :from::date AND :to::date
        GROUP BY o.id
        ORDER BY revenue DESC, o.name ASC`,
      { replacements: { from, to }, type: QueryTypes.SELECT }
    );
  }

  /**
   * Best sellers per outlet: most units first, then most revenue, then product id so the
   * order is always the same. One window query for every outlet, no query per outlet.
   */
  topProducts(from: string, to: string, limit: number, outletId?: number) {
    return sequelize.query<{
      outlet_slug: string;
      outlet_name: string;
      product_slug: string;
      sku: string;
      product_name: string;
      quantity: number;
      revenue: string;
      rank: number;
    }>(
      `WITH totals AS (
         SELECT d.outlet_id, d.product_id, SUM(d.quantity)::int AS quantity,
                SUM(d.revenue) AS revenue
           FROM outlet_daily_product_sales d
          WHERE d.sales_date BETWEEN :from::date AND :to::date
            AND (:outletId::bigint IS NULL OR d.outlet_id = :outletId::bigint)
          GROUP BY d.outlet_id, d.product_id
       ), ranked AS (
         SELECT t.*, ROW_NUMBER() OVER (
                  PARTITION BY t.outlet_id
                  ORDER BY t.quantity DESC, t.revenue DESC, t.product_id ASC
                )::int AS rank
           FROM totals t
       )
       SELECT o.slug AS outlet_slug, o.name AS outlet_name, p.slug AS product_slug, p.sku,
              p.name AS product_name, r.quantity, r.revenue, r.rank
         FROM ranked r
         JOIN outlets o ON o.id = r.outlet_id
         JOIN products p ON p.id = r.product_id
        WHERE r.rank <= :limit
        ORDER BY o.name ASC, r.rank ASC`,
      {
        replacements: { from, to, limit, outletId: outletId ?? null },
        type: QueryTypes.SELECT,
      }
    );
  }

  outlets() {
    return sequelize.query<{ slug: string; name: string }>(
      'SELECT slug, name FROM outlets ORDER BY name ASC',
      { type: QueryTypes.SELECT }
    );
  }

  dailyTotals(outletId: number, from: string, to: string) {
    return sequelize.query<{ day: string; revenue: string; units: number }>(
      `SELECT to_char(d.sales_date, 'YYYY-MM-DD') AS day, SUM(d.revenue) AS revenue,
              SUM(d.quantity)::int AS units
         FROM outlet_daily_product_sales d
        WHERE d.outlet_id = :outletId AND d.sales_date BETWEEN :from::date AND :to::date
        GROUP BY d.sales_date ORDER BY d.sales_date`,
      { replacements: { outletId, from, to }, type: QueryTypes.SELECT }
    );
  }

  /** Rebuilds a whole date range (all outlets, or one) from the sales table. */
  async rebuildRange(from: string, to: string, outletId?: number) {
    await sequelize.transaction(async (transaction: Transaction) => {
      const replacements = {
        from,
        to,
        outletId: outletId ?? null,
        tz: ENV_CONFIG.BUSINESS_TZ,
      };
      await sequelize.query(
        `DELETE FROM outlet_daily_product_sales
          WHERE sales_date BETWEEN :from::date AND :to::date
            AND (:outletId::bigint IS NULL OR outlet_id = :outletId::bigint)`,
        { replacements, transaction }
      );
      await sequelize.query(
        `INSERT INTO outlet_daily_product_sales
                (outlet_id, sales_date, product_id, quantity, revenue, updated_at)
         SELECT s.outlet_id, (s.created_at AT TIME ZONE :tz)::date, si.product_id,
                SUM(si.quantity)::int, SUM(si.line_total), now()
           FROM sales s JOIN sale_items si ON si.sale_id = s.id
          WHERE s.status = 'COMPLETED'
            AND (s.created_at AT TIME ZONE :tz)::date BETWEEN :from::date AND :to::date
            AND (:outletId::bigint IS NULL OR s.outlet_id = :outletId::bigint)
          GROUP BY s.outlet_id, (s.created_at AT TIME ZONE :tz)::date, si.product_id`,
        { replacements, transaction }
      );
    });
  }
}

export const reportsRepository = new ReportsRepository();
