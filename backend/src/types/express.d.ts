import type { Outlet } from '../models';

export interface AuthContext {
  user: {
    id: number;
    outlet_id: number | null;
    name: string;
    username: string;
    email: string;
    /** NULL for HQ users. */
    outlet_status: string | null;
  };
  /** Permission codes from every role the user holds. */
  permissions: Set<string>;
  token_id: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      /** Set by @OutletScope for routes under /outlets/:outletSlug. */
      outlet?: Outlet;
      /** Set by @RequireIdempotencyKey from the Idempotency-Key header. */
      idempotencyKey?: string;
    }
  }
}
