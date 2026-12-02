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
