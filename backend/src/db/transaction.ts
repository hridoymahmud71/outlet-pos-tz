import { Transaction } from 'sequelize';
import { sequelize } from '../config/database.config';

/**
 * Runs the callback in one database transaction (commit on success, rollback on throw).
 * Services use this so the Sequelize instance stays out of the service layer.
 */
export const withTransaction = <T>(
  work: (transaction: Transaction) => Promise<T>
): Promise<T> => sequelize.transaction((transaction) => work(transaction));
