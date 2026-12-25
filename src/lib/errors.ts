import type { ApiErrorCode } from "./types";

const STATUS: Record<ApiErrorCode, number> = {
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  invalid_input: 400,
  version_conflict: 409,
  too_large: 413,
  unsupported_file: 415,
  internal: 500,
};

/** An expected failure. Its message is safe to show to the user. */
export class AppError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;

  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = STATUS[code];
  }
}
