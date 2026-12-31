/**
 * Turns an error into a sentence a customer can read. Form validation failures
 * arrive as a JSON list, so only the message from each item is shown.
 */
export function friendlyError(error: unknown, fallback: string): string {
  const text = error instanceof Error ? error.message.trim() : "";
  if (!text) return fallback;
  if (!text.startsWith("[") && !text.startsWith("{")) return text;
  try {
    const issues: unknown = JSON.parse(text);
    if (!Array.isArray(issues)) return fallback;
    const messages = issues
      .map((issue) => (issue as { message?: unknown } | null)?.message)
      .filter((m): m is string => typeof m === "string" && m.length > 0);
    return messages.length > 0 ? Array.from(new Set(messages)).join(" ") : fallback;
  } catch {
    return fallback;
  }
}
