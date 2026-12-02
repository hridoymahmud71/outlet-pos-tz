/** Mirrors the backend JSON (snake_case). No mapping layer. */

export interface ApiSuccess<T> {
  status: number;
  message: string;
  data: T;
  meta?: PageMeta & Record<string, unknown>;
}

export interface PageMeta {
  currentPage: number;
  totalPages: number;
  totalItems: number;
}

export interface OutletRef {
  slug: string;
  name: string;
  status: string;
}

export interface AuthUser {
  username: string;
  name: string;
  email: string;
  outlet: OutletRef | null; // null = HQ user
  roles: { slug: string; name: string }[];
}

export interface Profile {
  user: AuthUser;
  permissions: string[];
}

export interface LoginResult extends Profile {
  token: string;
  expires_at: string;
}
