import { DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize';
import { sequelize } from '../config/database.config';

/** Join table: which permissions a role grants. */
class RolePermission extends Model<
  InferAttributes<RolePermission>,
  InferCreationAttributes<RolePermission>
> {
  declare role_id: number;
  declare permission_id: number;

  static associate() {
    // Join model only; relations are defined on Role and Permission.
  }
}

RolePermission.init(
  {
    role_id: { type: DataTypes.BIGINT, primaryKey: true },
    permission_id: { type: DataTypes.BIGINT, primaryKey: true },
  },
  { sequelize, tableName: 'role_permissions', underscored: true, timestamps: false }
);

export default RolePermission;
