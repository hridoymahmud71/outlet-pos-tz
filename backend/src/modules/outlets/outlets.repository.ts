import { fn, col, where as sqlWhere, Op, Transaction, WhereOptions } from 'sequelize';
import { Outlet, OutletReceiptCounter } from '../../models';
import { PageParams } from '../../utils/pagination.utils';
import { containsPattern } from '../../utils/like.utils';

export interface OutletListFilter {
  search?: string;
  /** Empty = every status. */
  statuses: string[];
}

class OutletsRepository {
  findBySlug(slug: string, transaction?: Transaction) {
    return Outlet.findOne({ where: { slug }, transaction });
  }

  findById(id: number, transaction?: Transaction) {
    return Outlet.findByPk(id, { transaction });
  }

  slugExists(slug: string, transaction?: Transaction) {
    return Outlet.count({ where: { slug }, transaction }).then((n) => n > 0);
  }

  /** Names are unique ignoring case. Pass exceptId when renaming, so an outlet may keep (or re-case) its own name. */
  nameExists(name: string, exceptId?: number, transaction?: Transaction) {
    const sameName = sqlWhere(fn('lower', col('name')), name.toLowerCase());
    const where = exceptId ? { [Op.and]: [sameName, { id: { [Op.ne]: exceptId } }] } : sameName;
    return Outlet.count({ where, transaction }).then((n) => n > 0);
  }

  codeExists(code: string, transaction?: Transaction) {
    return Outlet.count({ where: { code }, transaction }).then((n) => n > 0);
  }

  list(filter: OutletListFilter, { limit, offset }: PageParams) {
    const where: WhereOptions = {};
    if (filter.statuses.length) where.status = filter.statuses;
    if (filter.search) {
      const like = { [Op.iLike]: containsPattern(filter.search) };
      Object.assign(where, {
        [Op.or]: [{ name: like }, { code: like }, { slug: like }],
      });
    }
    return Outlet.findAndCountAll({
      where,
      order: [['name', 'ASC']],
      limit,
      offset,
    });
  }

  create(
    data: { slug: string; code: string; name: string; status?: string },
    transaction: Transaction
  ) {
    return Outlet.create(data as never, { transaction });
  }

  /** Receipt numbers start at 1; the sale flow bumps this row under a lock. */
  createReceiptCounter(outletId: number, transaction: Transaction) {
    return OutletReceiptCounter.create({ outlet_id: outletId } as never, {
      transaction,
    });
  }

  updateName(outletId: number, name: string, transaction?: Transaction) {
    return Outlet.update({ name }, { where: { id: outletId }, transaction });
  }

  updateStatus(outletId: number, status: string, transaction: Transaction) {
    return Outlet.update({ status, status_changed_at: new Date() } as never, {
      where: { id: outletId },
      transaction,
    });
  }
}

export const outletsRepository = new OutletsRepository();
