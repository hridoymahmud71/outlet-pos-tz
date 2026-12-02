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
 * Report read model: one row per outlet x business day x product (COMPLETED sales only),
 * recalculated by the sale listeners. Never edited by hand.
 */
class OutletDailyProductSales extends Model<
  InferAttributes<OutletDailyProductSales>,
  InferCreationAttributes<OutletDailyProductSales>
> {
  declare outlet_id: number;
  declare sales_date: string;
  declare product_id: number;
  declare quantity: number;
  declare revenue: string;
  declare updated_at: CreationOptional<Date>;

  static associate(models: Models) {
    OutletDailyProductSales.belongsTo(models.Outlet, { foreignKey: 'outlet_id', as: 'outlet' });
    OutletDailyProductSales.belongsTo(models.Product, { foreignKey: 'product_id', as: 'product' });
  }
}

OutletDailyProductSales.init(
  {
    outlet_id: { type: DataTypes.BIGINT, primaryKey: true },
    sales_date: { type: DataTypes.DATEONLY, primaryKey: true },
    product_id: { type: DataTypes.BIGINT, primaryKey: true },
    quantity: { type: DataTypes.INTEGER, allowNull: false },
    revenue: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
    updated_at: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'outlet_daily_product_sales',
    underscored: true,
    timestamps: true,
    createdAt: false,
    updatedAt: 'updated_at',
  }
);

export default OutletDailyProductSales;
