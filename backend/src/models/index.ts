import AuditLog from './auditLog.model';
import Outlet from './outlet.model';
import OutletDailyProductSales from './outletDailyProductSales.model';
import OutletInventory from './outletInventory.model';
import OutletProduct from './outletProduct.model';
import OutletReceiptCounter from './outletReceiptCounter.model';
import Permission from './permission.model';
import Product from './product.model';
import Role from './role.model';
import RolePermission from './rolePermission.model';
import Sale from './sale.model';
import SaleItem from './saleItem.model';
import User from './user.model';
import UserRole from './userRole.model';
import UserToken from './userToken.model';

/**
 * All models, registered explicitly (no filesystem scanning) so the list is
 * type-checked and works the same from src/ and dist/. Importing this module
 * once wires every association.
 */
export const models = {
  Outlet,
  User,
  UserToken,
  Permission,
  Role,
  RolePermission,
  UserRole,
  Product,
  OutletProduct,
  OutletInventory,
  OutletReceiptCounter,
  Sale,
  SaleItem,
  AuditLog,
  OutletDailyProductSales,
};

export type Models = typeof models;

Object.values(models).forEach((model) => model.associate(models));

export {
  AuditLog,
  Outlet,
  OutletDailyProductSales,
  OutletInventory,
  OutletProduct,
  OutletReceiptCounter,
  Permission,
  Product,
  Role,
  RolePermission,
  Sale,
  SaleItem,
  User,
  UserRole,
  UserToken,
};
