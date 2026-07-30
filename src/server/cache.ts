import "server-only";

import { revalidatePath } from "next/cache";

import { ROUTES } from "@/lib/routes";

/**
 * Cache invalidation targets.
 *
 * Every mutation in the original code called `revalidatePath("/")` and nothing else. The
 * consequence was a class of "it didn't save" bug that is hard to diagnose: liking,
 * commenting on, or deleting a post while on `/profile/[username]` mutated the database
 * correctly and then left the page showing stale data, because the route the user was actually
 * looking at was never invalidated.
 *
 * Centralising the targets means a mutation declares *what changed* rather than guessing
 * *which routes to refresh*, and adding a route later is one edit here instead of an audit of
 * eleven action handlers.
 *
 * Route paths themselves live in `lib/routes.ts` because client components need them too; this
 * module is server-only because `revalidatePath` is a server capability.
 */

/**
 * A post changed (created, deleted, liked, commented on).
 *
 * Invalidates the feed plus the author's profile. `authorUsername` is optional because a caller
 * does not always know it — passing `null` degrades to invalidating the feed only, which is
 * correct-but-incomplete rather than wrong.
 */
export const revalidatePost = (authorUsername: string | null): void => {
  revalidatePath(ROUTES.home);
  if (authorUsername) revalidatePath(ROUTES.profile(authorUsername));
};

/**
 * A follow edge changed.
 *
 * Touches four surfaces: the feed's suggestion list, the explore directory, and both users'
 * profiles (follower and following counts live on each).
 */
export const revalidateFollow = (viewerUsername: string, targetUsername: string | null): void => {
  revalidatePath(ROUTES.home);
  revalidatePath(ROUTES.explore);
  revalidatePath(ROUTES.profile(viewerUsername));
  if (targetUsername) revalidatePath(ROUTES.profile(targetUsername));
};

export const revalidateProfile = (username: string): void => {
  revalidatePath(ROUTES.profile(username));
  revalidatePath(ROUTES.home);
};

export const revalidateNotifications = (): void => {
  revalidatePath(ROUTES.notifications);
};
