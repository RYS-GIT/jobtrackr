export const MAX_LOGGED_ERROR_CHARS = 200;

/**
 * A log-safe error message. It is capped because a database error can echo the query parameters,
 * which may include CV or JD text. Never log chunk or document content directly.
 */
export function errorSummary(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  return message.slice(0, MAX_LOGGED_ERROR_CHARS);
}
