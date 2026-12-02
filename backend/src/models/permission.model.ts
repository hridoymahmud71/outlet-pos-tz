import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../config/database.config';
import { SCOPE, Scope } from '../constants/status.constant';
import type { Models } from './index';

/** Fixed catalog of actions; seeded by migration, never created through the API. */
class Permission extends Model<InferAttributes<Permission>, InferCreationAttributes<Permission>> {
  declare id: CreationOptional<number>;
  declare code: string;
  declare scope: Scope;
  declare description: string;

  static associate(models: Models) {
    Permission.belongsToMany(models.Role, {
      through: models.RolePermission,
      foreignKey: 'permission_id',
      otherKey: 'role_id',
      as: 'roles',
    });
  }
}

Permission.init(
  {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    code: { type: DataTypes.STRING(60), allowNull: false, unique: true },
    scope: {
      type: DataTypes.STRING(10),
      allowNull: false,
      validate: { isIn: [Object.values(SCOPE)] },
    },
    description: { type: DataTypes.STRING(255), allowNull: false },
  },
  { sequelize, tableName: 'permissions', underscored: true, timestamps: false }
);

export default Permission;
