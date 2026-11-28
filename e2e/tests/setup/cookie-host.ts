/**
 * Cookie domain for Playwright addCookies — must match the host in BASE_URL.
 * Hard-coding "localhost" breaks sessions when BASE_URL uses 127.0.0.1.
 */
export function cookieHostFromBaseUrl(
  baseUrl: string = process.env.BASE_URL || "http://localhost:3000",
): string {
  try {
    return new URL(baseUrl).hostname || "localhost";
  } catch {
    return "localhost";
  }
}
