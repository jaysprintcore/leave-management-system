export interface ApiResponse<TData> {
  success: boolean;
  message: string;
  data?: TData | null;
  error?: unknown;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginationParams {
  page: number;
  limit: number;
  sort: string;
  order: 'asc' | 'desc';
}

export interface PaginatedResult<TItem> {
  data: TItem[];
  pagination: PaginationMeta;
}

export interface PaginatedApiResponse<TItem> extends ApiResponse<TItem[]> {
  pagination: PaginationMeta;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
