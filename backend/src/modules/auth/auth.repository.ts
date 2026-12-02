import { Op, QueryTypes, Transaction } from 'sequelize';
import { sequelize } from '../../config/database.config';
import { Outlet, User, UserToken } from '../../models';

class AuthRepository {
  /** Login accepts an email or a username. Includes the password hash. */
  findUserForLogin(identifier: string) {
    return User.findOne({
      where: { [Op.or]: [{ email: identifier }, { username: identifier }] },
      include: [{ model: Outlet, as: 'outlet' }],
    });
  }

  findActiveUserById(id: number) {
    return User.scope('public').findByPk(id, {
      include: [{ model: Outlet, as: 'outlet' }],
    });
  }

  findToken(id: string) {
    return UserToken.findByPk(id);
  }

  createToken(
    data: { id: string; user_id: number; token_hash: string; expires_at: Date },
    transaction?: Transaction
  ) {
    return UserToken.create(data, { transaction });
  }

  deleteToken(id: string) {
    return UserToken.destroy({ where: { id } });
  }

  /** Revokes every session of the given users (deactivation, outlet closing). */
  deleteTokensForUsers(userIds: number[], transaction?: Transaction) {
    return UserToken.destroy({ where: { user_id: userIds }, transaction });
  }

  touchLastLogin(userId: number) {
    return User.update(
      { last_login_at: new Date() },
      { where: { id: userId } }
    );
  }

  /** Union of the permissions of every role the user holds. */
  async getPermissionCodes(userId: number): Promise<string[]> {
    const rows = await sequelize.query<{ code: string }>(
      `SELECT DISTINCT p.code
         FROM user_roles ur
         JOIN role_permissions rp ON rp.role_id = ur.role_id
         JOIN permissions p ON p.id = rp.permission_id
        WHERE ur.user_id = :userId
        ORDER BY p.code`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    );
    return rows.map((row) => row.code);
  }

  async getRoles(userId: number) {
    return sequelize.query<{ slug: string; name: string; scope: string }>(
      `SELECT r.slug, r.name, r.scope
         FROM user_roles ur JOIN roles r ON r.id = ur.role_id
        WHERE ur.user_id = :userId
        ORDER BY r.name`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    );
  }
}

export const authRepository = new AuthRepository();
