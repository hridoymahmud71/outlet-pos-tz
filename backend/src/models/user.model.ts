import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  NonAttribute,
} from 'sequelize';
import { sequelize } from '../config/database.config';
import type Outlet from './outlet.model';
import type { Models } from './index';

class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: CreationOptional<number>;
  /** NULL = HQ user; otherwise the single outlet this user belongs to. */
  declare outlet_id: number | null;
  declare name: string;
  declare username: string;
  declare email: string;
  declare password_hash: string;
  declare is_active: CreationOptional<boolean>;
  declare last_login_at: CreationOptional<Date | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;

  /** Present only when a query includes the outlet association. */
  declare outlet?: NonAttribute<Outlet>;

  static associate(models: Models) {
    User.belongsTo(models.Outlet, { foreignKey: 'outlet_id', as: 'outlet' });
    User.belongsToMany(models.Role, {
      through: models.UserRole,
      foreignKey: 'user_id',
      otherKey: 'role_id',
      as: 'roles',
    });
    User.hasMany(models.UserToken, { foreignKey: 'user_id', as: 'tokens' });
  }
}

User.init(
  {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    outlet_id: { type: DataTypes.BIGINT, allowNull: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    username: { type: DataTypes.STRING(60), allowNull: false, unique: true },
    email: { type: DataTypes.STRING(254), allowNull: false, unique: true },
    password_hash: { type: DataTypes.STRING(255), allowNull: false },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    last_login_at: { type: DataTypes.DATE, allowNull: true },
    created_at: DataTypes.DATE,
    updated_at: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'users',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    scopes: {
      // Never return the password hash unless a query asks for it explicitly.
      public: { attributes: { exclude: ['password_hash'] } },
    },
  }
);

export default User;
