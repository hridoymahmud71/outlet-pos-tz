import createError from 'http-errors';
import { UniqueConstraintError } from 'sequelize';
import { SYSTEM_ROLE } from '../../constants/permissions.constant';
import { OUTLET_STATUS, OutletStatus } from '../../constants/status.constant';
import { withTransaction } from '../../db/transaction';
import { Outlet } from '../../models';
import {
  buildPaginationMeta,
  toPageParams,
} from '../../utils/pagination.utils';
import { uniqueSlug } from '../../utils/slug.utils';
import { rolesService } from '../roles/roles.service';
import { usersService } from '../users/users.service';
import { Actor, UserContext } from '../users/users.types';
import { outletsRepository } from './outlets.repository';
import {
  AppointManagerInput,
  CreateOutletInput,
  ListOutletsQuery,
} from './outlets.validation';

export const toOutletView = (outlet: Outlet) => ({
  slug: outlet.slug,
  code: outlet.code,
  name: outlet.name,
  status: outlet.status,
  status_changed_at: outlet.status_changed_at,
  created_at: outlet.created_at,
});

/** Allowed status moves. CLOSED is final: history stays, the outlet never reopens. */
const TRANSITIONS: Record<OutletStatus, OutletStatus[]> = {
  UPCOMING: [OUTLET_STATUS.ACTIVE, OUTLET_STATUS.CLOSED],
  ACTIVE: [OUTLET_STATUS.TEMPORARILY_CLOSED, OUTLET_STATUS.CLOSED],
  TEMPORARILY_CLOSED: [OUTLET_STATUS.ACTIVE, OUTLET_STATUS.CLOSED],
  CLOSED: [],
};

const userContext = (outlet: Outlet): UserContext => ({
  outletId: outlet.id,
  outletSlug: outlet.slug,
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

  /** One transaction: the outlet, its receipt counter and its Outlet Manager role. */
  async create(input: CreateOutletInput) {
    if (await outletsRepository.codeExists(input.code)) {
      throw createError(409, 'This outlet code is already in use');
    }
    if (await outletsRepository.nameExists(input.name)) {
      throw createError(409, 'An outlet with this name already exists');
    }
    const slug = await uniqueSlug(input.name, (candidate) =>
      outletsRepository.slugExists(candidate)
    );
    try {
      const outlet = await withTransaction(async (transaction) => {
        const created = await outletsRepository.create(
          { slug, code: input.code, name: input.name, status: input.status },
          transaction
        );
        await outletsRepository.createReceiptCounter(created.id, transaction);
        await rolesService.createOutletManagerRole(
          created.id,
          transaction,
          SYSTEM_ROLE.OUTLET_MANAGER
        );
        return created;
      });
      return toOutletView(outlet);
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw createError(
          409,
          'An outlet with this name or code already exists'
        );
      }
      throw error;
    }
  }

  /** Renames the outlet. The slug stays the same so existing URLs keep working. */
  async rename(outlet: Outlet, name: string) {
    if (await outletsRepository.nameExists(name, outlet.id)) {
      throw createError(409, 'An outlet with this name already exists');
    }
    await outletsRepository.updateName(outlet.id, name);
    return toOutletView(await this.getBySlugOrFail(outlet.slug));
  }

  async changeStatus(outlet: Outlet, next: OutletStatus) {
    if (!TRANSITIONS[outlet.status as OutletStatus].includes(next)) {
      throw createError(
        409,
        `An outlet that is ${outlet.status} cannot become ${next}`
      );
    }
    await withTransaction(async (transaction) => {
      await outletsRepository.updateStatus(outlet.id, next, transaction);
      // Closing ends every staff session; history and reports stay readable for HQ.
      if (next === OUTLET_STATUS.CLOSED) {
        await usersService.revokeOutletSessions(outlet.id, transaction);
      }
    });
    return toOutletView(await this.getBySlugOrFail(outlet.slug));
  }

  // ---- Managers ----

  listManagers(outlet: Outlet) {
    return usersService.listByRole(
      userContext(outlet),
      SYSTEM_ROLE.OUTLET_MANAGER.slug
    );
  }

  /** HQ appoints a manager: an existing outlet user, or a brand new account. */
  async appointManager(
    outlet: Outlet,
    actor: Actor,
    input: AppointManagerInput
  ) {
    if (outlet.status === OUTLET_STATUS.CLOSED) {
      throw createError(409, 'A closed outlet cannot get new managers');
    }
    const ctx = userContext(outlet);
    const roleSlug = SYSTEM_ROLE.OUTLET_MANAGER.slug;

    if (input.new_user) {
      return usersService.create(
        ctx,
        actor,
        { ...input.new_user, role_slugs: [roleSlug] },
        { allowSystemRoles: true }
      );
    }
    return usersService.appointSystemRole(
      ctx,
      actor,
      input.existing_username!,
      roleSlug
    );
  }

  /** Removes the manager role from a user; an outlet always keeps at least one manager. */
  async removeManager(outlet: Outlet, username: string) {
    const ctx = userContext(outlet);
    const managers = await this.listManagers(outlet);
    if (
      managers.length <= 1 &&
      managers.some((manager) => manager.username === username)
    ) {
      throw createError(409, 'An outlet must keep at least one manager');
    }
    await usersService.removeSystemRole(
      ctx,
      username,
      SYSTEM_ROLE.OUTLET_MANAGER.slug
    );
  }
}

export const outletsService = new OutletsService();
