import { Scope } from '../../constants/status.constant';

/** Where a role lives: the HQ list (outletId null) or one outlet. */
export interface RoleContext {
  scope: Scope;
  outletId: number | null;
}

export interface RoleView {
  slug: string;
  name: string;
  scope: Scope;
  is_system: boolean;
  permissions: string[];
  user_count: number;
}
