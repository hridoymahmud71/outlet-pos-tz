import { Op, Transaction, WhereOptions } from 'sequelize';
import { Outlet } from '../../models';
import { PageParams } from '../../utils/pagination.utils';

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

  codeExists(code: string, transaction?: Transaction) {
    return Outlet.count({ where: { code }, transaction }).then((n) => n > 0);
  }

  list(filter: OutletListFilter, { limit, offset }: PageParams) {
    const where: WhereOptions = {};
    if (filter.statuses.length) where.status = filter.statuses;
    if (filter.search) {
      const like = { [Op.iLike]: `%${filter.search}%` };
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
}

export const outletsRepository = new OutletsRepository();
