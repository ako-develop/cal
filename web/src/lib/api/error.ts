/** Best-effort extraction of a human-readable message from an API error. */
export function errorMessage(error: unknown, fallback = "Что-то пошло не так"): string {
  if (!error) return fallback;
  if (typeof error === "string") return error;
  if (typeof error === "object") {
    const e = error as { message?: unknown; code?: unknown };
    if (typeof e.message === "string" && e.message.length > 0) return e.message;
  }
  return fallback;
}
