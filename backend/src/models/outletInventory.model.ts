import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../config/database.config';
import type { Models } from './index';

/**
 * Stock per outlet per assigned product. quantity can never go below 0 (DB CHECK);
 * sales decrement it with a conditional UPDATE in the repository, never read-modify-write.
 */
class OutletInventory extends Model<
  InferAttributes<OutletInventory>,
  InferCreationAttributes<OutletInventory>
> {
  declare outlet_id: number;
  declare product_id: number;
  declare quantity: CreationOptional<number>;
  declare low_stock_threshold: CreationOptional<number>;
  declare updated_at: CreationOptional<Date>;

  static associate(models: Models) {
    OutletInventory.belongsTo(models.Outlet, { foreignKey: 'outlet_id', as: 'outlet' });
    OutletInventory.belongsTo(models.Product, { foreignKey: 'product_id', as: 'product' });
  }
}

OutletInventory.init(
  {
    outlet_id: { type: DataTypes.BIGINT, primaryKey: true },
    product_id: { type: DataTypes.BIGINT, primaryKey: true },
    quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    low_stock_threshold: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 5 },
    updated_at: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'outlet_inventory',
    underscored: true,
    timestamps: true,
    createdAt: false,
    updatedAt: 'updated_at',
  }
);

export default OutletInventory;
