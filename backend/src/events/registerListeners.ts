import { registerAuditListeners } from '../modules/audit/audit.listeners';

let registered = false;

/** Wires every module's subscribers to the bus. Safe to call more than once. */
export const registerListeners = () => {
  if (registered) return;
  registered = true;
  registerAuditListeners();
};
