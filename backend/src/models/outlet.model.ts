import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../config/database.config';
import { OUTLET_STATUS, OutletStatus } from '../constants/status.constant';
import type { Models } from './index';

class Outlet extends Model<InferAttributes<Outlet>, InferCreationAttributes<Outlet>> {
  declare id: CreationOptional<number>;
  declare slug: string;
  declare code: string;
  declare name: string;
  declare status: CreationOptional<OutletStatus>;
  declare status_changed_at: CreationOptional<Date>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;

  static associate(models: Models) {
    Outlet.hasMany(models.User, { foreignKey: 'outlet_id', as: 'users' });
    Outlet.hasMany(models.Role, { foreignKey: 'outlet_id', as: 'roles' });
    Outlet.hasMany(models.OutletProduct, { foreignKey: 'outlet_id', as: 'outlet_products' });
    Outlet.hasMany(models.OutletInventory, { foreignKey: 'outlet_id', as: 'inventory' });
    Outlet.hasOne(models.OutletReceiptCounter, { foreignKey: 'outlet_id', as: 'receipt_counter' });
    Outlet.hasMany(models.Sale, { foreignKey: 'outlet_id', as: 'sales' });
  }
}

Outlet.init(
  {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    slug: { type: DataTypes.STRING(80), allowNull: false, unique: true },
    code: { type: DataTypes.STRING(10), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: OUTLET_STATUS.UPCOMING,
      validate: { isIn: [Object.values(OUTLET_STATUS)] },
    },
    status_changed_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    created_at: DataTypes.DATE,
    updated_at: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'outlets',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    scopes: {
      // "Current" outlets: everything except permanently closed ones.
      current: { where: { status: [OUTLET_STATUS.UPCOMING, OUTLET_STATUS.ACTIVE, OUTLET_STATUS.TEMPORARILY_CLOSED] } },
    },
  }
);

export default Outlet;
