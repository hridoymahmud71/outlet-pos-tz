/** Where a user lives: HQ (outletId null) or one outlet. */
export interface UserContext {
  outletId: number | null;
  outletSlug: string | null;
}

export interface UserRoleRef {
  slug: string;
  name: string;
  is_system: boolean;
}

export interface UserView {
  username: string;
  name: string;
  email: string;
  is_active: boolean;
  last_login_at: Date | null;
  created_at: Date;
  outlet_slug: string | null;
  roles: { slug: string; name: string }[];
}

/** Who is making the request. */
export interface Actor {
  id: number;
  permissions: Set<string>;
}
