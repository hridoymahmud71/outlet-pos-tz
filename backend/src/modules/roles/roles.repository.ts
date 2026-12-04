import { col, fn, Op, Transaction, where } from 'sequelize';
import { Permission, Role, RolePermission, UserRole } from '../../models';
import { Scope } from '../../constants/status.constant';

const withPermissions = [
  {
    model: Permission,
    as: 'permissions',
    attributes: ['id', 'code'],
    through: { attributes: [] },
  },
];

class RolesRepository {
  listPermissions(scope?: Scope) {
    return Permission.findAll({
      where: scope ? { scope } : {},
      order: [
        ['scope', 'ASC'],
        ['code', 'ASC'],
      ],
    });
  }

  findPermissionsByCodes(codes: string[], transaction?: Transaction) {
    return Permission.findAll({ where: { code: codes }, transaction });
  }

  findBySlug(outletId: number | null, slug: string, transaction?: Transaction) {
    return Role.findOne({
      where: { outlet_id: outletId, slug },
      include: withPermissions,
      transaction,
    });
  }

  findBySlugs(outletId: number | null, slugs: string[]) {
    return Role.findAll({
      where: { outlet_id: outletId, slug: slugs },
      include: withPermissions,
    });
  }

  list(outletId: number | null) {
    return Role.findAll({
      where: { outlet_id: outletId },
      include: withPermissions,
      order: [
        ['is_system', 'DESC'],
        ['name', 'ASC'],
      ],
    });
  }

  /** Is this name taken in the same place (head office, or one outlet), ignoring upper and lower case? */
  nameExists(outletId: number | null, name: string, exceptRoleId?: number, transaction?: Transaction) {
    return Role.count({
      where: {
        outlet_id: outletId,
        [Op.and]: [where(fn('lower', col('name')), name.trim().toLowerCase())],
        ...(exceptRoleId ? { id: { [Op.ne]: exceptRoleId } } : {}),
      },
      transaction,
    }).then((n) => n > 0);
  }

  slugExists(outletId: number | null, slug: string, transaction?: Transaction) {
    return Role.count({
      where: { outlet_id: outletId, slug },
      transaction,
    }).then((n) => n > 0);
  }

  /** role id -> number of users holding it. */
  async countUsers(roleIds: number[]): Promise<Map<number, number>> {
    if (!roleIds.length) return new Map();
    const rows = (await UserRole.count({
      where: { role_id: roleIds },
      group: ['role_id'],
    })) as unknown as { role_id: number; count: number }[];
    return new Map(rows.map((row) => [Number(row.role_id), Number(row.count)]));
  }

  create(
    data: {
      outlet_id: number | null;
      scope: Scope;
      name: string;
      slug: string;
      is_system?: boolean;
    },
    transaction: Transaction
  ) {
    return Role.create(data as never, { transaction });
  }

  async setPermissions(
    roleId: number,
    permissionIds: number[],
    transaction: Transaction
  ) {
    await RolePermission.destroy({ where: { role_id: roleId }, transaction });
    await RolePermission.bulkCreate(
      permissionIds.map((permission_id) => ({
        role_id: roleId,
        permission_id,
      })),
      { transaction }
    );
  }

  rename(roleId: number, name: string, transaction: Transaction) {
    return Role.update({ name }, { where: { id: roleId }, transaction });
  }

  countAssignedUsers(roleId: number, transaction?: Transaction) {
    return UserRole.count({ where: { role_id: roleId }, transaction });
  }

  destroy(roleId: number, transaction: Transaction) {
    return Role.destroy({ where: { id: roleId }, transaction });
  }
}

export const rolesRepository = new RolesRepository();
