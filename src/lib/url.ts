/**
 * Safe handling of user-supplied URLs.
 *
 * React escapes text content, so `{user.website}` cannot inject markup — but it does
 * *not* sanitise URL attributes. `<a href={user.website}>` with a stored value of
 * `javascript:alert(document.cookie)` executes on click. The original code had exactly
 * this shape in the profile sidebar, with no protocol check and no `rel="noopener"`.
 *
 * Two layers defend against it, and both are needed:
 *   1. At write time, the profile schema rejects non-http(s) URLs (see `users/model`).
 *   2. At read time, these helpers re-validate — because rows written before the
 *      schema existed are still in the database, and a validator that only runs on
 *      write is a validator that trusts historical data.
 */

const SAFE_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);

/**
 * Parses a user-supplied website value into a URL safe to place in `href`.
 *
 * Returns `null` for anything that is not http(s) — including `javascript:`, `data:`,
 * `vbscript:` and protocol-relative values — so call sites can render plain text
 * instead of a live link. Returning `null` rather than throwing keeps this usable
 * directly inside JSX.
 *
 * A bare host like `example.com` parses as the (unsafe) `example:` protocol, so it is
 * retried as `https://example.com`, which is what a user typing "example.com" means.
 */
export const toSafeExternalUrl = (value: string | null | undefined): string | null => {
  if (!value) return null;

  const trimmed = value.trim();
  if (trimmed.length === 0) return null;

  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const url = new URL(candidate);
    if (!SAFE_PROTOCOLS.has(url.protocol)) return null;
    // Reject `https://` with no host, which parses successfully but links nowhere.
    if (url.hostname.length === 0) return null;
    return url.toString();
  } catch {
    return null;
  }
};

/**
 * Display form of a URL: host plus path, without the scheme or a trailing slash.
 * `https://example.com/about/` → `example.com/about`.
 *
 * Showing the scheme wastes horizontal space in a sidebar and adds no information,
 * but the *host* must stay visible so users can see where a link actually goes.
 */
export const formatUrlForDisplay = (value: string): string => {
  const safe = toSafeExternalUrl(value);
  if (!safe) return value;

  const url = new URL(safe);
  const path = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
  return `${url.host}${path}${url.search}`;
};
