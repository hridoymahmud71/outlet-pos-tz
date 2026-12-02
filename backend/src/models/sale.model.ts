import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../config/database.config';
import {
  PAYMENT_METHOD,
  PaymentMethod,
  SALE_STATUS,
  SaleStatus,
} from '../constants/status.constant';
import type { Models } from './index';

/** A completed checkout. Created only after payment; voiding keeps the row and receipt number. */
class Sale extends Model<InferAttributes<Sale>, InferCreationAttributes<Sale>> {
  declare id: CreationOptional<number>;
  declare outlet_id: number;
  declare receipt_no: number;
  declare receipt_code: string;
  declare total_amount: string;
  declare payment_method: PaymentMethod;
  declare status: CreationOptional<SaleStatus>;
  declare idempotency_key: string;
  declare request_hash: string;
  declare created_by: number;
  declare created_at: CreationOptional<Date>;
  declare voided_at: CreationOptional<Date | null>;
  declare voided_by: CreationOptional<number | null>;
  declare void_reason: CreationOptional<string | null>;

  static associate(models: Models) {
    Sale.belongsTo(models.Outlet, { foreignKey: 'outlet_id', as: 'outlet' });
    Sale.belongsTo(models.User, { foreignKey: 'created_by', as: 'cashier' });
    Sale.belongsTo(models.User, { foreignKey: 'voided_by', as: 'voider' });
    Sale.hasMany(models.SaleItem, { foreignKey: 'sale_id', as: 'items' });
  }
}

Sale.init(
  {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    outlet_id: { type: DataTypes.BIGINT, allowNull: false },
    receipt_no: { type: DataTypes.BIGINT, allowNull: false },
    receipt_code: { type: DataTypes.STRING(30), allowNull: false, unique: true },
    total_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    payment_method: {
      type: DataTypes.STRING(10),
      allowNull: false,
      validate: { isIn: [Object.values(PAYMENT_METHOD)] },
    },
    status: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: SALE_STATUS.COMPLETED,
      validate: { isIn: [Object.values(SALE_STATUS)] },
    },
    idempotency_key: { type: DataTypes.UUID, allowNull: false },
    request_hash: { type: DataTypes.CHAR(64), allowNull: false },
    created_by: { type: DataTypes.BIGINT, allowNull: false },
    created_at: DataTypes.DATE,
    voided_at: { type: DataTypes.DATE, allowNull: true },
    voided_by: { type: DataTypes.BIGINT, allowNull: true },
    void_reason: { type: DataTypes.STRING(255), allowNull: true },
  },
  {
    sequelize,
    tableName: 'sales',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false,
    scopes: {
      completed: { where: { status: SALE_STATUS.COMPLETED } },
    },
  }
);

export default Sale;
