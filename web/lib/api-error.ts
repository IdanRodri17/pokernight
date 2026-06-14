/**
 * Turn a FastAPI error body into a safe display string.
 * FastAPI 422s return `detail` as an ARRAY of objects, which crashes React if
 * rendered directly — this always returns a string.
 */
export function apiError(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "detail" in body) {
    const d = (body as { detail: unknown }).detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d)) {
      const msgs = d
        .map((e) =>
          e && typeof e === "object" && "msg" in e
            ? String((e as { msg: unknown }).msg)
            : "",
        )
        .filter(Boolean);
      if (msgs.length) return msgs.join("; ");
    }
  }
  return fallback;
}
