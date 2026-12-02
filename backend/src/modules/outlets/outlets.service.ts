import createError from 'http-errors';
import { OUTLET_STATUS } from '../../constants/status.constant';
import { Outlet } from '../../models';
import {
  buildPaginationMeta,
  toPageParams,
} from '../../utils/pagination.utils';
import { outletsRepository } from './outlets.repository';
import { ListOutletsQuery } from './outlets.validation';

export const toOutletView = (outlet: Outlet) => ({
  slug: outlet.slug,
  code: outlet.code,
  name: outlet.name,
  status: outlet.status,
  status_changed_at: outlet.status_changed_at,
  created_at: outlet.created_at,
});

class OutletsService {
  /** Used by the OutletScope decorator and by other modules. */
  async getBySlugOrFail(slug: string) {
    const outlet = await outletsRepository.findBySlug(slug);
    if (!outlet) throw createError(404, 'Outlet not found');
    return outlet;
  }

  async list(query: ListOutletsQuery) {
    const page = toPageParams(query);
    // Default: everything except permanently closed outlets.
    const statuses =
      query.status === 'all'
        ? []
        : query.status
          ? [query.status]
          : [
              OUTLET_STATUS.UPCOMING,
              OUTLET_STATUS.ACTIVE,
              OUTLET_STATUS.TEMPORARILY_CLOSED,
            ];
    const { rows, count } = await outletsRepository.list(
      { search: query.search, statuses },
      page
    );
    return {
      items: rows.map(toOutletView),
      meta: buildPaginationMeta(count, page),
    };
  }
}

export const outletsService = new OutletsService();
