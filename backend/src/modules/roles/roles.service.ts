import createError from 'http-errors';
import { UniqueConstraintError } from 'sequelize';
import { OUTLET_PERMISSIONS } from '../../constants/permissions.constant';
import { SCOPE, Scope } from '../../constants/status.constant';
import { withTransaction } from '../../db/transaction';
import { Role } from '../../models';
import { Transaction } from 'sequelize';
import { uniqueSlug } from '../../utils/slug.utils';
import { rolesRepository } from './roles.repository';
import { RoleContext, RoleView } from './roles.types';
import { CreateRoleInput, UpdateRoleInput } from './roles.validation';

const codesOf = (role: Role) => (role.permissions ?? []).map((p) => p.code);

class RolesService {
  async listPermissions(scope?: Scope) {
    const rows = await rolesRepository.listPermissions(scope);
    return rows.map((p) => ({
      code: p.code,
      scope: p.scope,
      description: p.description,
    }));
  }

  async list(ctx: RoleContext): Promise<RoleView[]> {
    return this.toViews(ctx, await rolesRepository.list(ctx.outletId));
  }

  async create(
    ctx: RoleContext,
    actorPermissions: Set<string>,
    input: CreateRoleInput
  ): Promise<RoleView> {
    const permissionIds = await this.resolvePermissions(
      ctx,
      actorPermissions,
      input.permissions ?? []
    );
    // Two roles with one name cannot be told apart in a list or a picker, so a name is used once per place.
    if (await rolesRepository.nameExists(ctx.outletId, input.name)) {
      throw createError(409, 'A role with this name already exists');
    }
    const slug = await uniqueSlug(input.name, (candidate) =>
      rolesRepository.slugExists(ctx.outletId, candidate)
    );
    try {
      await withTransaction(async (transaction) => {
        const role = await rolesRepository.create(
          { outlet_id: ctx.outletId, scope: ctx.scope, name: input.name, slug },
          transaction
        );
        await rolesRepository.setPermissions(
          role.id,
          permissionIds,
          transaction
        );
      });
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw createError(409, 'A role with this name already exists');
      }
      throw error;
    }
    return this.getView(ctx, slug);
  }

  async update(
    ctx: RoleContext,
    actorPermissions: Set<string>,
    slug: string,
    input: UpdateRoleInput
  ): Promise<RoleView> {
    const role = await this.getEditable(ctx, actorPermissions, slug);
    if (input.name && (await rolesRepository.nameExists(ctx.outletId, input.name, role.id))) {
      throw createError(409, 'A role with this name already exists');
    }
    const permissionIds = input.permissions
      ? await this.resolvePermissions(ctx, actorPermissions, input.permissions)
      : undefined;

    await withTransaction(async (transaction) => {
      if (input.name)
        await rolesRepository.rename(role.id, input.name, transaction);
      if (permissionIds) {
        await rolesRepository.setPermissions(
          role.id,
          permissionIds,
          transaction
        );
      }
    });
    return this.getView(ctx, slug);
  }

  async remove(ctx: RoleContext, actorPermissions: Set<string>, slug: string) {
    const role = await this.getEditable(ctx, actorPermissions, slug);
    await withTransaction(async (transaction) => {
      if (
        (await rolesRepository.countAssignedUsers(role.id, transaction)) > 0
      ) {
        throw createError(409, 'This role is still assigned to users');
      }
      await rolesRepository.destroy(role.id, transaction);
    });
  }

  /** The auto-created "Outlet Manager" role: every outlet permission. Called when an outlet is created. */
  async createOutletManagerRole(
    outletId: number,
    transaction: Transaction,
    role: { name: string; slug: string }
  ) {
    const permissions = await rolesRepository.findPermissionsByCodes(
      [...OUTLET_PERMISSIONS],
      transaction
    );
    const created = await rolesRepository.create(
      {
        outlet_id: outletId,
        scope: SCOPE.OUTLET,
        name: role.name,
        slug: role.slug,
        is_system: true,
      },
      transaction
    );
    await rolesRepository.setPermissions(
      created.id,
      permissions.map((p) => p.id),
      transaction
    );
    return created;
  }

  /** Roles by slug within one context, with their permission codes. 400 when a slug is unknown. */
  async findForAssignment(ctx: RoleContext, slugs: string[]) {
    if (!slugs.length) return [];
    const roles = await rolesRepository.findBySlugs(ctx.outletId, slugs);
    const found = new Set(roles.map((r) => r.slug));
    const missing = slugs.filter((slug) => !found.has(slug));
    if (missing.length)
      throw createError(400, `Unknown role: ${missing.join(', ')}`);
    return roles.map((role) => ({
      id: role.id,
      slug: role.slug,
      is_system: role.is_system,
      permissions: codesOf(role),
    }));
  }

  private async getView(ctx: RoleContext, slug: string) {
    const role = await rolesRepository.findBySlug(ctx.outletId, slug);
    if (!role) throw createError(404, 'Role not found');
    return (await this.toViews(ctx, [role]))[0];
  }

  /** Loads a custom role the caller may change: not a system role, no permissions above the caller. */
  private async getEditable(
    ctx: RoleContext,
    actorPermissions: Set<string>,
    slug: string
  ) {
    const role = await rolesRepository.findBySlug(ctx.outletId, slug);
    if (!role) throw createError(404, 'Role not found');
    if (role.is_system)
      throw createError(403, 'System roles cannot be changed');
    if (codesOf(role).some((code) => !actorPermissions.has(code))) {
      throw createError(
        403,
        'You cannot change a role that has permissions you do not hold'
      );
    }
    return role;
  }

  /** Validates codes against the catalog, the role scope and what the caller may grant. */
  private async resolvePermissions(
    ctx: RoleContext,
    actorPermissions: Set<string>,
    codes: string[]
  ): Promise<number[]> {
    const unique = [...new Set(codes)];
    const rows = await rolesRepository.findPermissionsByCodes(unique);
    const known = new Map(rows.map((p) => [p.code, p]));

    const unknown = unique.filter((code) => !known.has(code));
    if (unknown.length) {
      throw createError(400, `Unknown permission: ${unknown.join(', ')}`);
    }
    if (ctx.scope === SCOPE.OUTLET) {
      const hq = rows
        .filter((p) => p.scope !== SCOPE.OUTLET)
        .map((p) => p.code);
      if (hq.length) {
        throw createError(
          400,
          `Outlet roles can only hold outlet permissions: ${hq.join(', ')}`
        );
      }
    }
    const notHeld = unique.filter((code) => !actorPermissions.has(code));
    if (notHeld.length) {
      throw createError(
        403,
        `You cannot grant permissions you do not hold: ${notHeld.join(', ')}`
      );
    }
    return rows.map((p) => p.id);
  }

  private async toViews(ctx: RoleContext, roles: Role[]): Promise<RoleView[]> {
    const counts = await rolesRepository.countUsers(roles.map((r) => r.id));
    return roles.map((role) => ({
      slug: role.slug,
      name: role.name,
      scope: ctx.scope,
      is_system: role.is_system,
      permissions: codesOf(role).sort(),
      user_count: counts.get(role.id) ?? 0,
    }));
  }
}

export const rolesService = new RolesService();
