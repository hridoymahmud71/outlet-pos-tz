import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../config/database.config';
import type { Models } from './index';

/** A product assigned to an outlet, with an optional outlet-specific price. */
class OutletProduct extends Model<
  InferAttributes<OutletProduct>,
  InferCreationAttributes<OutletProduct>
> {
  declare outlet_id: number;
  declare product_id: number;
  /** NULL = use products.base_price. */
  declare price_override: string | null;
  declare is_active: CreationOptional<boolean>;
  declare assigned_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;

  static associate(models: Models) {
    OutletProduct.belongsTo(models.Outlet, { foreignKey: 'outlet_id', as: 'outlet' });
    OutletProduct.belongsTo(models.Product, { foreignKey: 'product_id', as: 'product' });
  }
}

OutletProduct.init(
  {
    outlet_id: { type: DataTypes.BIGINT, primaryKey: true },
    product_id: { type: DataTypes.BIGINT, primaryKey: true },
    price_override: { type: DataTypes.DECIMAL(12, 2), allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    assigned_at: DataTypes.DATE,
    updated_at: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'outlet_products',
    underscored: true,
    timestamps: true,
    createdAt: 'assigned_at',
    updatedAt: 'updated_at',
  }
);

export default OutletProduct;
