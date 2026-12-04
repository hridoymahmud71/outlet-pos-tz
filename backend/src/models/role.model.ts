import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  NonAttribute,
} from 'sequelize';
import { sequelize } from '../config/database.config';
import { SCOPE, Scope } from '../constants/status.constant';
import type Permission from './permission.model';
import type { Models } from './index';

/** Named bundle of permissions. HQ role: outlet_id NULL. Outlet role: belongs to one outlet. */
class Role extends Model<InferAttributes<Role>, InferCreationAttributes<Role>> {
  declare id: CreationOptional<number>;
  declare outlet_id: number | null;
  declare scope: Scope;
  declare name: string;
  declare slug: string;
  declare is_system: CreationOptional<boolean>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;

  /** Present only when a query includes the permissions association. */
  declare permissions?: NonAttribute<Permission[]>;

  static associate(models: Models) {
    Role.belongsTo(models.Outlet, { foreignKey: 'outlet_id', as: 'outlet' });
    Role.belongsToMany(models.Permission, {
      through: models.RolePermission,
      foreignKey: 'role_id',
      otherKey: 'permission_id',
      as: 'permissions',
    });
    Role.belongsToMany(models.User, {
      through: models.UserRole,
      foreignKey: 'role_id',
      otherKey: 'user_id',
      as: 'users',
    });
  }
}

Role.init(
  {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    outlet_id: { type: DataTypes.BIGINT, allowNull: true },
    scope: {
      type: DataTypes.STRING(10),
      allowNull: false,
      validate: { isIn: [Object.values(SCOPE)] },
    },
    name: { type: DataTypes.STRING(80), allowNull: false },
    slug: { type: DataTypes.STRING(80), allowNull: false },
    is_system: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_at: DataTypes.DATE,
    updated_at: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'roles',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);

export default Role;
