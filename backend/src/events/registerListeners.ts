import { registerAuthListeners } from '../modules/auth/auth.listeners';
import { registerAuditListeners } from '../modules/audit/audit.listeners';
import { registerInventoryListeners } from '../modules/inventory/inventory.listeners';
import { registerReportsListeners } from '../modules/reports/reports.listeners';

let registered = false;

/** Wires every module's subscribers to the bus. Safe to call more than once. */
export const registerListeners = () => {
  if (registered) return;
  registered = true;
  registerAuthListeners();
  registerAuditListeners();
  registerInventoryListeners();
  registerReportsListeners();
};
