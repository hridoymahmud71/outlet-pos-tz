import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../config/database.config';

/** Join table: which roles a user has (only roles from the user's own scope). */
class UserRole extends Model<InferAttributes<UserRole>, InferCreationAttributes<UserRole>> {
  declare user_id: number;
  declare role_id: number;
  declare assigned_by: number | null;
  declare assigned_at: CreationOptional<Date>;

  static associate() {
    // Join model only; relations are defined on User and Role.
  }
}

UserRole.init(
  {
    user_id: { type: DataTypes.BIGINT, primaryKey: true },
    role_id: { type: DataTypes.BIGINT, primaryKey: true },
    assigned_by: { type: DataTypes.BIGINT, allowNull: true },
    assigned_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, tableName: 'user_roles', underscored: true, timestamps: false }
);

export default UserRole;
