import * as yup from 'yup';
import { PaginationMeta } from '../types/apiResponse.type';

export interface PageParams {
  page: number;
  limit: number;
  offset: number;
}

export const paginationQuerySchema = yup.object({
  page: yup.number().typeError('page must be a number').integer().min(1).default(1),
  limit: yup.number().typeError('limit must be a number').integer().min(1).max(100).default(20),
  search: yup.string().trim().max(100).optional(),
});

export const toPageParams = (query: { page?: number; limit?: number }): PageParams => {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  return { page, limit, offset: (page - 1) * limit };
};

export const buildPaginationMeta = (totalItems: number, { page, limit }: PageParams): PaginationMeta => ({
  currentPage: page,
  totalPages: Math.max(1, Math.ceil(totalItems / limit)),
  totalItems,
});
