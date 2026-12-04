import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../config/database.config';
import type { Models } from './index';

/** Append-only history, written by an event listener after each change commits. */
class AuditLog extends Model<InferAttributes<AuditLog>, InferCreationAttributes<AuditLog>> {
  declare id: CreationOptional<number>;
  declare event_id: string;
  declare event_type: string;
  declare actor_user_id: number | null;
  declare outlet_id: number | null;
  declare entity_type: string;
  declare entity_id: string;
  declare payload: CreationOptional<Record<string, unknown>>;
  declare created_at: CreationOptional<Date>;

  static associate(models: Models) {
    AuditLog.belongsTo(models.User, { foreignKey: 'actor_user_id', as: 'actor' });
    AuditLog.belongsTo(models.Outlet, { foreignKey: 'outlet_id', as: 'outlet' });
  }
}

AuditLog.init(
  {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    event_id: { type: DataTypes.UUID, allowNull: false, unique: true },
    event_type: { type: DataTypes.STRING(60), allowNull: false },
    actor_user_id: { type: DataTypes.BIGINT, allowNull: true },
    outlet_id: { type: DataTypes.BIGINT, allowNull: true },
    entity_type: { type: DataTypes.STRING(40), allowNull: false },
    entity_id: { type: DataTypes.STRING(80), allowNull: false },
    payload: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    created_at: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'audit_logs',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false,
  }
);

export default AuditLog;
