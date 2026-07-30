"use server";

import * as repository from "@/features/users/api/user.repository";
import type { UserActivity, UserProfile, UserSummary } from "@/features/users/model/user";
import { searchInput, updateProfileInput, userIdInput } from "@/features/users/model/user.schema";
import { defineAction } from "@/server/action/define-action";
import { getViewer } from "@/server/auth/viewer";
import { revalidateFollow, revalidateProfile } from "@/server/cache";
import { paginationInput, type Page } from "@/server/db/pagination";

/**
 * User server actions.
 *
 * Deliberately *not* exported here: any equivalent of the old `getUserByClerkId`. The
 * viewer's own identity is delivered to the client tree once, from the server, via
 * `ViewerProvider` — so no client component ever needs to ask the server "who am I?", and
 * the unauthenticated lookup-by-id endpoint that leaked email addresses has no reason to
 * exist.
 */

/** Paginated directory for the explore page. Public: signed-out visitors can browse. */
export const fetchDirectory = defineAction({
  name: "users.directory",
  auth: "optional",
  input: paginationInput.extend(searchInput.shape),
  handler: ({ input, ctx }): Promise<Page<UserSummary>> =>
    repository.findDirectory(ctx.viewer?.id ?? null, input.query, input),
});

/**
 * Toggles following the given user.
 *
 * Returns `{ following, followerCount }` so the client reconciles against the server rather
 * than inverting a local boolean. The original returned `undefined` when unauthenticated and
 * `{ success: false }` on error, and `FollowButton` ignored the value entirely — it reported
 * "User followed successfully" every time, including on failure.
 */
export const toggleFollow = defineAction({
  name: "users.toggleFollow",
  auth: "required",
  input: userIdInput,
  rateLimit: "toggle",
  handler: async ({ input, ctx }): Promise<{ following: boolean; followerCount: number }> => {
    const result = await repository.toggleFollow(ctx.viewer.id, input.userId);

    // Follower and following counts render on both profiles, plus the feed's suggestion
    // list and the explore directory. The original invalidated only `/`.
    revalidateFollow(ctx.viewer.username, await repository.findUsernameById(input.userId));

    return result;
  },
});

/**
 * Updates the viewer's own profile.
 *
 * `auth: "required"` plus a repository call scoped to `ctx.viewer.id` means the target row
 * is derived from the session and is not addressable from the request. There is no `userId`
 * in the input for a caller to tamper with.
 */
export const updateProfile = defineAction({
  name: "users.updateProfile",
  auth: "required",
  input: updateProfileInput,
  rateLimit: "profile",
  handler: async ({ input, ctx }): Promise<UserProfile> => {
    const profile = await repository.updateProfile(ctx.viewer.id, input);
    revalidateProfile(ctx.viewer.username);
    return profile;
  },
});

// ── Server-side reads for React Server Components ────────────────────────────
// Direct repository access for the trusted server render path. An RSC is already
// authenticated and does not need the rate limit, the `unknown` input or the result
// envelope — see the equivalent note in `posts/api/post.actions.ts`.

export const getProfile = async (username: string): Promise<UserProfile | null> => {
  const viewer = await getViewer();
  return repository.findProfileByUsername(username, viewer?.id ?? null);
};

export const getDirectoryPage = async (search = ""): Promise<Page<UserSummary>> => {
  const viewer = await getViewer();
  return repository.findDirectory(viewer?.id ?? null, search, paginationInput.parse({}));
};

/** Follow suggestions for the sidebar. Empty for signed-out visitors: nothing to suggest. */
const SUGGESTION_COUNT = 3;

export const getSuggestions = async (): Promise<readonly UserSummary[]> => {
  const viewer = await getViewer();
  if (!viewer) return [];
  return repository.findSuggestions(viewer.id, SUGGESTION_COUNT);
};

export const getViewerActivity = async (): Promise<UserActivity | null> => {
  const viewer = await getViewer();
  if (!viewer) return null;
  return repository.findActivity(viewer.id);
};
