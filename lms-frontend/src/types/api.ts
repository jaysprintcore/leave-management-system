export interface ApiResponse<TData> {
  success: boolean;
  message: string;
  data?: TData | null;
  error?: unknown;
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
