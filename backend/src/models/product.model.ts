import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../config/database.config';
import { PRODUCT_STATUS, ProductStatus } from '../constants/status.constant';
import type { Models } from './index';

/** HQ master catalog entry. Never deleted: moves through `status`. */
class Product extends Model<InferAttributes<Product>, InferCreationAttributes<Product>> {
  declare id: CreationOptional<number>;
  declare slug: string;
  declare sku: string;
  declare barcode: string | null;
  declare name: string;
  declare category: string;
  declare description: string | null;
  /** NUMERIC(12,2) comes back as a string; convert with utils/money. */
  declare base_price: string;
  declare status: CreationOptional<ProductStatus>;
  declare status_changed_at: CreationOptional<Date>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;

  static associate(models: Models) {
    Product.hasMany(models.OutletProduct, { foreignKey: 'product_id', as: 'outlet_products' });
    Product.hasMany(models.OutletInventory, { foreignKey: 'product_id', as: 'inventory' });
    Product.hasMany(models.SaleItem, { foreignKey: 'product_id', as: 'sale_items' });
  }
}

Product.init(
  {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    slug: { type: DataTypes.STRING(120), allowNull: false, unique: true },
    sku: { type: DataTypes.STRING(40), allowNull: false, unique: true },
    barcode: { type: DataTypes.STRING(40), allowNull: true, unique: true },
    name: { type: DataTypes.STRING(160), allowNull: false },
    category: { type: DataTypes.STRING(60), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    base_price: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: PRODUCT_STATUS.UPCOMING,
      validate: { isIn: [Object.values(PRODUCT_STATUS)] },
    },
    status_changed_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    created_at: DataTypes.DATE,
    updated_at: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'products',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    scopes: {
      // "Current" catalog: everything except retired products.
      current: {
        where: { status: [PRODUCT_STATUS.UPCOMING, PRODUCT_STATUS.ACTIVE, PRODUCT_STATUS.INACTIVE] },
      },
    },
  }
);

export default Product;
