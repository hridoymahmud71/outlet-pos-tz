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

export type ProductStatus = 'UPCOMING' | 'ACTIVE' | 'INACTIVE' | 'DISCONTINUED';

export interface Product {
  slug: string;
  sku: string;
  barcode: string | null;
  name: string;
  category: string;
  description: string | null;
  base_price: string; // exact decimal string, e.g. "1850.00"
  status: ProductStatus;
  status_changed_at: string;
  created_at: string;
}
