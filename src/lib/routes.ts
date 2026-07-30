/**
 * Route paths.
 *
 * Client-safe by design, and it has to be: the navigation model, the error boundary and the
 * not-found pages all need route paths, and two of those are client components. These
 * previously lived in `server/cache.ts` next to the `revalidate*` helpers, which is where the
 * build caught it — importing that module from `error.tsx` pulled `next/cache` and the whole
 * `server-only` chain into a client bundle.
 *
 * Splitting them is the correct separation regardless: a URL string is not privileged
 * information, whereas cache invalidation is a server capability.
 */
export const ROUTES = {
  home: "/",
  explore: "/explore",
  notifications: "/notifications",
  profile: (username: string) => `/profile/${username}`,
} as const;
