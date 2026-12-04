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
  status: OutletStatus;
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

export type OutletStatus = 'UPCOMING' | 'ACTIVE' | 'TEMPORARILY_CLOSED' | 'CLOSED';

export interface Outlet {
  slug: string;
  code: string;
  name: string;
  status: OutletStatus;
  status_changed_at: string;
  created_at: string;
}

/** A user as the user-management endpoints return them. */
export interface StaffUser {
  username: string;
  name: string;
  email: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  outlet_slug: string | null;
  roles: { slug: string; name: string }[];
}

/** One product assigned to an outlet, with its price override and stock. */
export interface OutletAssignment {
  product_slug: string;
  sku: string;
  barcode: string | null;
  name: string;
  category: string;
  description: string | null;
  product_status: ProductStatus;
  base_price: string;
  price_override: string | null;
  effective_price: string;
  is_active: boolean;
  quantity: number;
  low_stock_threshold: number;
  low_stock: boolean;
  clearance: boolean;
  assigned_at: string;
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

/** A role with the permission codes it grants. */
export interface Role {
  slug: string;
  name: string;
  scope: 'HQ' | 'OUTLET';
  is_system: boolean;
  permissions: string[];
  user_count: number;
}

/** One entry of the fixed permission catalog. */
export interface PermissionInfo {
  code: string;
  scope: 'HQ' | 'OUTLET';
  description: string;
}

/** One line of the audit trail. */
export interface AuditEntry {
  event_id: string;
  event_type: string;
  actor: { username: string; name: string } | null;
  outlet: { slug: string; name: string } | null;
  entity_type: string;
  entity_id: string | null;
  payload: Record<string, unknown> | null;
  created_at: string;
}

/** Answer to the report endpoints: the data plus how fresh it is. */
export interface ReportMeta {
  cached: boolean;
  generated_at: string;
}

export interface RevenueByOutlet {
  from: string;
  to: string;
  total_revenue: string;
  total_units: number;
  outlets: { outlet_slug: string; outlet_name: string; revenue: string; units: number }[];
}

export interface TopProduct {
  rank: number;
  product_slug: string;
  sku: string;
  name: string;
  quantity: number;
  revenue: string;
}

export interface TopProductsByOutlet {
  from: string;
  to: string;
  limit: number;
  outlets: { outlet_slug: string; outlet_name: string; products: TopProduct[] }[];
}

export interface OutletSummary {
  outlet: { slug: string; name: string };
  from: string;
  to: string;
  total_revenue: string;
  total_units: number;
  days: { date: string; revenue: string; units: number }[];
  top_products: TopProduct[];
}

export interface SaleItem {
  product_slug: string;
  sku: string;
  name: string;
  quantity: number;
  unit_price: string;
  line_total: string;
}

/** A sale as the API returns it: the receipt. */
export interface Sale {
  receipt_no: number;
  receipt_code: string;
  status: 'COMPLETED' | 'VOIDED';
  payment_method: 'CASH' | 'CARD';
  total_amount: string;
  created_at: string;
  cashier: { username: string; name: string } | null;
  voided_at: string | null;
  voided_by: { username: string; name: string } | null;
  void_reason: string | null;
  items?: SaleItem[];
}

/** The stock of one product at one outlet. */
export interface StockItem {
  product_slug: string;
  sku: string;
  name: string;
  category: string;
  product_status: ProductStatus;
  quantity: number;
  low_stock_threshold: number;
  /** At or below the threshold. */
  low_stock: boolean;
  updated_at: string;
}
