import createError from 'http-errors';
import { Transaction, UniqueConstraintError } from 'sequelize';
import { SCOPE } from '../../constants/status.constant';
import { withTransaction } from '../../db/transaction';
import { User } from '../../models';
import {
  buildPaginationMeta,
  toPageParams,
} from '../../utils/pagination.utils';
import { hashPassword } from '../../utils/password.utils';
import { authService } from '../auth/auth.service';
import { rolesService } from '../roles/roles.service';
import { RoleContext } from '../roles/roles.types';
import { usersRepository } from './users.repository';
import { Actor, UserContext, UserView } from './users.types';
import {
  CreateUserInput,
  ListUsersQuery,
  UpdateUserInput,
} from './users.validation';

const toRoleContext = (ctx: UserContext): RoleContext =>
  ctx.outletId === null
    ? { scope: SCOPE.HQ, outletId: null }
    : { scope: SCOPE.OUTLET, outletId: ctx.outletId };

interface AssignableRole {
  slug: string;
  is_system: boolean;
  permissions: string[];
}

class UsersService {
  async list(ctx: UserContext, query: ListUsersQuery) {
    const page = toPageParams(query);
    const { rows, count } = await usersRepository.list(
      ctx.outletId,
      {
        search: query.search,
        isActive: query.is_active ? query.is_active === 'yes' : undefined,
      },
      page
    );
    return {
      items: await this.toViews(ctx, rows),
      meta: buildPaginationMeta(count, page),
    };
  }

  async get(ctx: UserContext, username: string): Promise<UserView> {
    const user = await this.getOrFail(ctx, username);
    return (await this.toViews(ctx, [user]))[0];
  }

  /**
   * Creates a user in the given context (HQ or one outlet) with optional roles.
   * `allowSystemRoles` is only for the outlet-managers flow, which may hand out Outlet Manager.
   */
  async create(
    ctx: UserContext,
    actor: Actor,
    input: CreateUserInput,
    options: { allowSystemRoles?: boolean } = {}
  ): Promise<UserView> {
    const roles = await rolesService.findForAssignment(
      toRoleContext(ctx),
      input.role_slugs ?? []
    );
    this.assertAssignable(ctx, actor, roles, options.allowSystemRoles);

    const taken = await usersRepository.identityTaken(
      input.email,
      input.username
    );
    if (taken.username)
      throw createError(409, 'This username is already taken');
    if (taken.email) throw createError(409, 'This email is already in use');

    const password_hash = await hashPassword(input.password);
    try {
      await withTransaction(async (transaction) => {
        const user = await usersRepository.create(
          {
            outlet_id: ctx.outletId,
            name: input.name,
            email: input.email,
            username: input.username,
            password_hash,
          },
          transaction
        );
        await usersRepository.changeRoles(
          user.id,
          [],
          roles.map((role) => role.id),
          actor.id,
          transaction
        );
      });
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw createError(409, 'This username or email is already in use');
      }
      throw error;
    }
    return this.get(ctx, input.username);
  }

  async update(
    ctx: UserContext,
    actor: Actor,
    username: string,
    input: UpdateUserInput
  ): Promise<UserView> {
    const user = await this.getOrFail(ctx, username);
    await this.assertCanManage(actor, user);

    if (input.is_active === false && user.id === actor.id) {
      throw createError(400, 'You cannot deactivate your own account');
    }
    if (input.email && input.email !== user.email) {
      const taken = await usersRepository.identityTaken(
        input.email,
        user.username,
        undefined,
        user.id
      );
      if (taken.email) throw createError(409, 'This email is already in use');
    }

    const changes: Parameters<typeof usersRepository.update>[1] = {};
    if (input.name !== undefined) changes.name = input.name;
    if (input.email !== undefined) changes.email = input.email;
    if (input.is_active !== undefined) changes.is_active = input.is_active;
    if (input.password !== undefined) {
      changes.password_hash = await hashPassword(input.password);
    }

    await withTransaction(async (transaction) => {
      await usersRepository.update(user.id, changes, transaction);
      // A disabled account or a new password ends every open session.
      if (input.is_active === false || input.password !== undefined) {
        await authService.revokeSessions([user.id], transaction);
      }
    });
    return this.get(ctx, username);
  }

  /** Replaces the user's roles with the given list. System roles of an outlet user are never touched. */
  async setRoles(
    ctx: UserContext,
    actor: Actor,
    username: string,
    roleSlugs: string[]
  ): Promise<UserView> {
    const user = await this.getOrFail(ctx, username);
    if (user.id === actor.id) {
      throw createError(403, 'You cannot change your own roles');
    }
    await this.assertCanManage(actor, user);

    const roleCtx = toRoleContext(ctx);
    const requested = await rolesService.findForAssignment(roleCtx, [
      ...new Set(roleSlugs),
    ]);
    if (ctx.outletId !== null && requested.some((role) => role.is_system)) {
      throw createError(
        403,
        'System roles are assigned through the outlet managers endpoint'
      );
    }

    const currentRefs =
      (await usersRepository.rolesOf([user.id])).get(user.id) ?? [];
    const current = await rolesService.findForAssignment(
      roleCtx,
      currentRefs.map((role) => role.slug)
    );

    // Outlet users keep their system roles (Outlet Manager) whatever the list says.
    const keep = new Set(
      ctx.outletId === null
        ? []
        : current.filter((r) => r.is_system).map((r) => r.id)
    );
    const finalIds = new Set([...requested.map((r) => r.id), ...keep]);
    const currentIds = new Set(current.map((r) => r.id));

    const added = requested.filter((role) => !currentIds.has(role.id));
    const removed = current.filter((role) => !finalIds.has(role.id));
    this.assertAssignable(ctx, actor, [...added, ...removed]);

    await withTransaction((transaction) =>
      usersRepository.changeRoles(
        user.id,
        removed.map((role) => role.id),
        added.map((role) => role.id),
        actor.id,
        transaction
      )
    );
    return this.get(ctx, username);
  }

  /** Staff of one outlet who hold the given role, for example "outlet-manager". */
  async listByRole(ctx: UserContext, roleSlug: string): Promise<UserView[]> {
    const users = await usersRepository.findByRoleSlug(ctx.outletId!, roleSlug);
    return this.toViews(ctx, users);
  }

  /** Gives an existing outlet user a system role (used when appointing managers). */
  async appointSystemRole(
    ctx: UserContext,
    actor: Actor,
    username: string,
    roleSlug: string
  ): Promise<UserView> {
    const user = await this.getOrFail(ctx, username);
    const [role] = await rolesService.findForAssignment(toRoleContext(ctx), [
      roleSlug,
    ]);
    const held = (await usersRepository.rolesOf([user.id])).get(user.id) ?? [];
    if (held.some((r) => r.slug === role.slug)) {
      throw createError(409, 'This user already has that role');
    }
    await withTransaction((transaction) =>
      usersRepository.changeRoles(user.id, [], [role.id], actor.id, transaction)
    );
    return this.get(ctx, username);
  }

  /** Takes a system role away from an outlet user. */
  async removeSystemRole(ctx: UserContext, username: string, roleSlug: string) {
    const user = await this.getOrFail(ctx, username);
    const [role] = await rolesService.findForAssignment(toRoleContext(ctx), [
      roleSlug,
    ]);
    const held = (await usersRepository.rolesOf([user.id])).get(user.id) ?? [];
    if (!held.some((r) => r.slug === role.slug)) {
      throw createError(404, 'This user does not have that role');
    }
    await withTransaction((transaction) =>
      usersRepository.changeRoles(user.id, [role.id], [], user.id, transaction)
    );
  }

  /** Ends every session of an outlet's staff (used when the outlet closes). */
  async revokeOutletSessions(outletId: number, transaction: Transaction) {
    const ids = await usersRepository.idsOfOutlet(outletId, transaction);
    if (ids.length) await authService.revokeSessions(ids, transaction);
  }

  private async getOrFail(ctx: UserContext, username: string) {
    const user = await usersRepository.findInContext(ctx.outletId, username);
    if (!user) throw createError(404, 'User not found');
    return user;
  }

  /** Nobody can manage a user who holds permissions they lack. */
  private async assertCanManage(actor: Actor, target: User) {
    if (target.id === actor.id) return;
    const targetPermissions = await authService.getPermissionCodes(target.id);
    if (targetPermissions.some((code) => !actor.permissions.has(code))) {
      throw createError(
        403,
        'You cannot manage a user who has permissions you do not hold'
      );
    }
  }

  private assertAssignable(
    ctx: UserContext,
    actor: Actor,
    roles: AssignableRole[],
    allowSystemRoles = false
  ) {
    for (const role of roles) {
      if (ctx.outletId !== null && role.is_system) {
        if (!allowSystemRoles) {
          throw createError(
            403,
            'System roles are assigned through the outlet managers endpoint'
          );
        }
        // Appointing a manager is allowed by outlets.manage itself, so the
        // held-permissions rule does not apply to system roles here.
        continue;
      }
      if (role.permissions.some((code) => !actor.permissions.has(code))) {
        throw createError(
          403,
          `You cannot assign or remove the role "${role.slug}": it has permissions you do not hold`
        );
      }
    }
  }

  private async toViews(ctx: UserContext, users: User[]): Promise<UserView[]> {
    const roles = await usersRepository.rolesOf(users.map((u) => u.id));
    return users.map((user) => ({
      username: user.username,
      name: user.name,
      email: user.email,
      is_active: user.is_active,
      last_login_at: user.last_login_at,
      created_at: user.created_at,
      outlet_slug: ctx.outletSlug,
      roles: (roles.get(user.id) ?? []).map(({ slug, name }) => ({
        slug,
        name,
      })),
    }));
  }
}

export const usersService = new UsersService();
