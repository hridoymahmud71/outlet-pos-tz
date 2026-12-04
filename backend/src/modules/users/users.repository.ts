import { Op, QueryTypes, Transaction, WhereOptions } from 'sequelize';
import { sequelize } from '../../config/database.config';
import { Role, User, UserRole } from '../../models';
import { PageParams } from '../../utils/pagination.utils';
import { UserRoleRef } from './users.types';
import { containsPattern } from '../../utils/like.utils';

class UsersRepository {
  findInContext(
    outletId: number | null,
    username: string,
    transaction?: Transaction
  ) {
    return User.scope('public').findOne({
      where: { outlet_id: outletId, username },
      transaction,
    });
  }

  async identityTaken(
    email: string,
    username: string,
    transaction?: Transaction,
    exceptUserId?: number
  ) {
    const rows = await User.findAll({
      attributes: ['id', 'email', 'username'],
      where: { [Op.or]: [{ email }, { username }] },
      transaction,
    });
    const others = rows.filter((row) => row.id !== exceptUserId);
    return {
      email: others.some((row) => row.email === email),
      username: others.some((row) => row.username === username),
    };
  }

  list(
    outletId: number | null,
    filter: { search?: string; isActive?: boolean },
    { limit, offset }: PageParams
  ) {
    const where: WhereOptions = { outlet_id: outletId };
    if (filter.isActive !== undefined)
      Object.assign(where, { is_active: filter.isActive });
    if (filter.search) {
      const like = { [Op.iLike]: containsPattern(filter.search) };
      Object.assign(where, {
        [Op.or]: [{ name: like }, { username: like }, { email: like }],
      });
    }
    return User.scope('public').findAndCountAll({
      where,
      order: [['name', 'ASC']],
      limit,
      offset,
    });
  }

  create(
    data: {
      outlet_id: number | null;
      name: string;
      email: string;
      username: string;
      password_hash: string;
    },
    transaction: Transaction
  ) {
    return User.create(data as never, { transaction });
  }

  update(
    userId: number,
    data: Partial<{
      name: string;
      email: string;
      password_hash: string;
      is_active: boolean;
    }>,
    transaction: Transaction
  ) {
    return User.update(data, { where: { id: userId }, transaction });
  }

  /** user id -> roles held (slug, name, system flag). */
  async rolesOf(userIds: number[], transaction?: Transaction) {
    const map = new Map<number, (UserRoleRef & { id: number })[]>();
    if (!userIds.length) return map;
    const rows = await sequelize.query<{
      user_id: number;
      id: number;
      slug: string;
      name: string;
      is_system: boolean;
    }>(
      `SELECT ur.user_id, r.id, r.slug, r.name, r.is_system
         FROM user_roles ur JOIN roles r ON r.id = ur.role_id
        WHERE ur.user_id IN (:userIds)
        ORDER BY r.name`,
      { replacements: { userIds }, type: QueryTypes.SELECT, transaction }
    );
    rows.forEach((row) => {
      const list = map.get(row.user_id) ?? [];
      list.push({
        id: row.id,
        slug: row.slug,
        name: row.name,
        is_system: row.is_system,
      });
      map.set(row.user_id, list);
    });
    return map;
  }

  /** Users of an outlet holding the given role (for example the outlet managers). */
  findByRoleSlug(
    outletId: number,
    roleSlug: string,
    transaction?: Transaction
  ) {
    return User.scope('public').findAll({
      include: [
        {
          model: Role,
          as: 'roles',
          attributes: [],
          where: { outlet_id: outletId, slug: roleSlug },
          through: { attributes: [] },
          required: true,
        },
      ],
      order: [['name', 'ASC']],
      transaction,
    });
  }

  async idsOfOutlet(outletId: number, transaction?: Transaction) {
    const rows = await User.findAll({
      attributes: ['id'],
      where: { outlet_id: outletId },
      transaction,
    });
    return rows.map((row) => row.id);
  }

  async changeRoles(
    userId: number,
    removeRoleIds: number[],
    addRoleIds: number[],
    assignedBy: number,
    transaction: Transaction
  ) {
    if (removeRoleIds.length) {
      await UserRole.destroy({
        where: { user_id: userId, role_id: removeRoleIds },
        transaction,
      });
    }
    if (addRoleIds.length) {
      await UserRole.bulkCreate(
        addRoleIds.map((role_id) => ({
          user_id: userId,
          role_id,
          assigned_by: assignedBy,
        })),
        { transaction }
      );
    }
  }
}

export const usersRepository = new UsersRepository();
