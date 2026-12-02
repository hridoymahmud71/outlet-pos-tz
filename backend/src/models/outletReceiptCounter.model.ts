import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../config/database.config';
import type { Models } from './index';

/** Last receipt number issued per outlet; incremented inside the sale transaction. */
class OutletReceiptCounter extends Model<
  InferAttributes<OutletReceiptCounter>,
  InferCreationAttributes<OutletReceiptCounter>
> {
  declare outlet_id: number;
  declare last_number: CreationOptional<number>;
  declare updated_at: CreationOptional<Date>;

  static associate(models: Models) {
    OutletReceiptCounter.belongsTo(models.Outlet, { foreignKey: 'outlet_id', as: 'outlet' });
  }
}

OutletReceiptCounter.init(
  {
    outlet_id: { type: DataTypes.BIGINT, primaryKey: true },
    last_number: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
    updated_at: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'outlet_receipt_counters',
    underscored: true,
    timestamps: true,
    createdAt: false,
    updatedAt: 'updated_at',
  }
);

export default OutletReceiptCounter;
