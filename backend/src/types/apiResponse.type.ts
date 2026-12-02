export interface PaginationMeta {
  currentPage: number;
  totalPages: number;
  totalItems: number;
}

export interface ApiResponse<T> {
  status: number;
  message: string;
  data?: T;
  meta?: PaginationMeta | Record<string, unknown> | null;
}

export interface ApiErrorResponse {
  status: number;
  message: string;
  errors?: string[];
}
