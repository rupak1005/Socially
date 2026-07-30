"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * The signed-in user, as client components are allowed to see them.
 *
 * Note what is absent: `email` and `clerkId`. Client components need to know *who* the
 * viewer is (to render their avatar, link to their profile, and branch on signed-in state)
 * and nothing more. Making that explicit in the type means the sensitive fields cannot
 * reach the browser by someone widening a prop.
 */
export interface PublicViewer {
  readonly id: string;
  readonly username: string;
  readonly name: string | null;
  readonly image: string | null;
}

const ViewerContext = createContext<PublicViewer | null>(null);

/**
 * Provides the viewer to the client tree, resolved once on the server.
 *
 * This replaces the original approach, and it is the fix for the app's worst security bug
 * rather than merely a tidier one.
 *
 * Previously, `DesktopNavbar` and `MobileNavbar` each ran a `useEffect` that called
 * `getUserByClerkId(user.id)` — a server action exported from a `"use server"` file that
 * took a caller-supplied `clerkId` and returned the entire user row, `email` included, with
 * no authentication and no authorisation. It existed solely so the navbar could learn the
 * signed-in user's own username in order to build a `/profile/[username]` link.
 *
 * So the app shipped an unauthenticated PII endpoint to solve a problem the server already
 * knew the answer to. Passing the viewer down from the server layout:
 *   - deletes the endpoint, and with it the enumeration vector;
 *   - removes two client-side fetch waterfalls, so the profile link is correct in the first
 *     paint instead of appearing after a round trip (it previously fell back to `/profile`,
 *     a route that does not exist);
 *   - avoids prop-drilling the viewer through the nav, sidebar, composer and every post.
 *
 * Context (not a store) because this value is immutable for the lifetime of a request:
 * there is nothing to subscribe to, so context costs nothing and needs no library.
 */
export function ViewerProvider({
  viewer,
  children,
}: {
  readonly viewer: PublicViewer | null;
  readonly children: ReactNode;
}) {
  return <ViewerContext.Provider value={viewer}>{children}</ViewerContext.Provider>;
}

/** The viewer, or `null` when signed out. */
export const useViewer = (): PublicViewer | null => useContext(ViewerContext);

/**
 * The viewer, asserted to exist.
 *
 * For components that only render inside an authenticated branch. Throwing on `null` turns
 * a misplaced component into an immediate, obvious failure during development rather than a
 * cascade of `undefined` reads at runtime.
 */
export const useRequiredViewer = (): PublicViewer => {
  const viewer = useContext(ViewerContext);

  if (!viewer) {
    throw new Error("useRequiredViewer was called outside an authenticated subtree.");
  }

  return viewer;
};
