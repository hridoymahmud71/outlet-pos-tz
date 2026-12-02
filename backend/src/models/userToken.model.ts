import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../config/database.config';
import type { Models } from './index';

/** Server-side record of an issued JWT (id = jti), so logout can revoke it. */
class UserToken extends Model<InferAttributes<UserToken>, InferCreationAttributes<UserToken>> {
  declare id: string;
  declare user_id: number;
  declare token_hash: string;
  declare expires_at: Date;
  declare created_at: CreationOptional<Date>;

  static associate(models: Models) {
    UserToken.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  }
}

UserToken.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true },
    user_id: { type: DataTypes.BIGINT, allowNull: false },
    token_hash: { type: DataTypes.CHAR(64), allowNull: false },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    created_at: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'user_tokens',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false,
  }
);

export default UserToken;
