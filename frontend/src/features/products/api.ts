import { api } from '@/lib/api';
import type { ApiSuccess, Product, ProductStatus } from '@/types/api';

export interface ProductListParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  status?: ProductStatus | 'all';
}

export interface ProductInput {
  name: string;
  sku?: string; // only when creating
  barcode: string | null;
  category: string;
  description: string | null;
  base_price: string;
  status?: 'UPCOMING' | 'ACTIVE'; // only when creating
}

export const listProducts = async (params: ProductListParams) => {
  const res = await api.get<ApiSuccess<Product[]>>('/products', { params });
  return { items: res.data.data, meta: res.data.meta! };
};

/** Every category in use, A to Z. */
export const listCategories = async () =>
  (await api.get<ApiSuccess<string[]>>('/products/categories')).data.data;

export const getProduct = async (slug: string) =>
  (await api.get<ApiSuccess<Product>>(`/products/${slug}`)).data.data;

export const createProduct = async (input: ProductInput) =>
  (await api.post<ApiSuccess<Product>>('/products', input)).data.data;

export const updateProduct = async (slug: string, input: Omit<ProductInput, 'sku' | 'status'>) =>
  (await api.patch<ApiSuccess<Product>>(`/products/${slug}`, input)).data.data;

export const changeProductStatus = async (slug: string, status: ProductStatus) =>
  (await api.patch<ApiSuccess<Product>>(`/products/${slug}/status`, { status })).data.data;
