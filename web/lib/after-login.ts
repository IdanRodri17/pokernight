// Logging in returns people to the page that asked for it (`?callbackUrl=`).

/** The page to open after logging in. Only ever one of ours: a crafted link must
 *  not be able to send someone who just logged in to another site. */
export function pageAfterLogin(callbackUrl: unknown, origin: string): string {
  if (typeof callbackUrl !== "string") return "/app";
  try {
    const url = new URL(callbackUrl, origin);
    // "/.//evil.example" has our origin but a path that browsers read as a host.
    if (url.origin === origin && !url.pathname.startsWith("//")) {
      return url.pathname + url.search + url.hash;
    }
  } catch {
    // Not a URL at all.
  }
  return "/app";
}

/** Carry the destination along when switching between login and sign-up. */
export function withCallback(path: string, callbackUrl: unknown): string {
  return typeof callbackUrl === "string"
    ? `${path}?callbackUrl=${encodeURIComponent(callbackUrl)}`
    : path;
}
