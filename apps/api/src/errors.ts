export class AppError extends Error {
  constructor(
    public status: 400 | 401 | 403 | 404 | 409 | 429 | 501 | 502,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
