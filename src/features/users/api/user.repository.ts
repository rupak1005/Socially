import "server-only";

import type { Prisma } from "@prisma/client";

import {
  toUserProfile,
  toUserSummary,
  type UserActivity,
  type UserProfile,
  type UserSummary,
} from "@/features/users/model/user";
import type { UpdateProfileInput } from "@/features/users/model/user.schema";
import { errors } from "@/server/action/result";
import { db } from "@/server/db/client";
import {
  buildPage,
  cursorArgs,
  mapPage,
  type Page,
  type PaginationInput,
} from "@/server/db/pagination";
import { profileSelect, userSummarySelect } from "@/server/db/selectors";

/**
 * User data access.
 *
 * The two queries replaced here were the app's worst data-layer offenders:
 *
 *   `getUserByClerkId(clerkId)` — exported from a `"use server"` file, unauthenticated,
 *     took an attacker-supplied id and returned the whole `User` row including `email`.
 *     It has no replacement by design: the only legitimate caller wanted the *viewer's own*
 *     username, which the server already knows (see `components/providers/viewer-provider`).
 *
 *   `getAllUsers()` — no pagination, no filter, returned every user's bio, location,
 *     website and join date, and stamped a copy of `currentUserId` onto every row. It is
 *     now `findDirectory`: paginated, searchable, and viewer-scoped in the database.
 */

/**
 * Viewer-scoped follow lookup, composed into the summary selector.
 *
 * Answers "does the viewer follow this user?" with a bounded index probe on the composite
 * primary key instead of transferring follower sets. Omitted entirely for anonymous
 * viewers, where the answer is known to be false.
 */
const followedByViewer = (viewerId: string) =>
  ({
    where: { followerId: viewerId },
    select: { followerId: true },
    take: 1,
  }) satisfies Prisma.User$followersArgs;

const summarySelectFor = (viewerId: string | null) =>
  ({
    ...userSummarySelect,
    ...(viewerId ? { followers: followedByViewer(viewerId) } : {}),
  }) satisfies Prisma.UserSelect;

export const findProfileByUsername = async (
  username: string,
  viewerId: string | null,
): Promise<UserProfile | null> => {
  const row = await db.user.findUnique({ where: { username }, select: profileSelect });
  if (!row) return null;

  const viewerIsFollowing = viewerId === null ? false : await isFollowing(viewerId, row.id);

  return toUserProfile(row, viewerId, viewerIsFollowing);
};

export const isFollowing = async (followerId: string, followingId: string): Promise<boolean> => {
  const edge = await db.follows.findUnique({
    where: { followerId_followingId: { followerId, followingId } },
    select: { followerId: true },
  });

  return edge !== null;
};

/**
 * Paginated, searchable user directory.
 *
 * `mode: "insensitive"` matters for a name search: without it Postgres `contains` is
 * case-sensitive, so searching "ada" would not find "Ada". The search is unindexed
 * (`ILIKE '%term%'` cannot use a btree index), which is acceptable at this scale but is the
 * first thing to revisit — a `pg_trgm` GIN index is the standard next step, and pagination
 * is already in place to keep the result set bounded meanwhile.
 */
export const findDirectory = async (
  viewerId: string | null,
  search: string,
  pagination: PaginationInput,
): Promise<Page<UserSummary>> => {
  const where: Prisma.UserWhereInput = {
    // Exclude the viewer: a directory that suggests you follow yourself is noise.
    ...(viewerId ? { NOT: { id: viewerId } } : {}),
    ...(search.length > 0
      ? {
          OR: [
            { username: { contains: search, mode: "insensitive" } },
            { name: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const rows = await db.user.findMany({
    where,
    select: summarySelectFor(viewerId),
    // Most-followed first, then a stable tiebreak. `createdAt desc` (the original order)
    // makes a directory a list of the newest accounts, which is the least useful ranking.
    orderBy: [{ followers: { _count: "desc" } }, { createdAt: "desc" }, { id: "desc" }],
    ...cursorArgs(pagination),
  });

  return mapPage(buildPage(rows, pagination.limit), (row) => toUserSummary(row, viewerId));
};

/**
 * Follow suggestions: users the viewer does not already follow, most-followed first.
 *
 * `viewerIsFollowing` is always false by construction, since the query excludes existing
 * follows — so the viewer-scoped join is skipped entirely.
 */
export const findSuggestions = async (
  viewerId: string,
  limit: number,
): Promise<readonly UserSummary[]> => {
  const rows = await db.user.findMany({
    where: {
      NOT: [{ id: viewerId }, { followers: { some: { followerId: viewerId } } }],
    },
    select: userSummarySelect,
    orderBy: [{ followers: { _count: "desc" } }, { createdAt: "desc" }],
    take: limit,
  });

  return rows.map((row) => toUserSummary(row, viewerId));
};

/**
 * Toggles the follow edge and returns the resulting state.
 *
 * The follow row and the target's notification are written in one transaction: a follow
 * recorded without its notification silently loses the only signal the followed user gets.
 * Unfollowing intentionally does not delete the historical notification — removing it would
 * rewrite the target's history.
 */
export const toggleFollow = async (
  followerId: string,
  followingId: string,
): Promise<{ following: boolean; followerCount: number }> => {
  if (followerId === followingId) {
    throw errors.conflict("You can't follow yourself.");
  }

  const target = await db.user.findUnique({
    where: { id: followingId },
    select: { id: true, username: true },
  });
  if (!target) throw errors.notFound("That account");

  const existing = await db.follows.findUnique({
    where: { followerId_followingId: { followerId, followingId } },
    select: { followerId: true },
  });

  if (existing) {
    await db.follows.delete({ where: { followerId_followingId: { followerId, followingId } } });
  } else {
    await db.$transaction([
      db.follows.create({ data: { followerId, followingId } }),
      db.notification.create({
        data: { type: "FOLLOW", userId: followingId, creatorId: followerId },
      }),
    ]);
  }

  const followerCount = await db.follows.count({ where: { followingId } });

  return { following: !existing, followerCount };
};

/**
 * Updates the viewer's own profile.
 *
 * Scoped by `id`, taken from the session rather than from the request body, so this cannot
 * be pointed at another user's row. The original took `clerkId` from `auth()` — which was
 * safe — but validated nothing it wrote.
 */
export const updateProfile = async (
  userId: string,
  data: UpdateProfileInput,
): Promise<UserProfile> => {
  const row = await db.user.update({
    where: { id: userId },
    data: {
      name: data.name,
      bio: data.bio,
      location: data.location,
      website: data.website,
    },
    select: profileSelect,
  });

  return toUserProfile(row, userId, false);
};

/**
 * Aggregate activity for the viewer's own dashboard.
 *
 * `likesReceived` is computed with a `count` over the viewer's posts rather than the
 * original approach, which loaded every post the user had ever written (each with its own
 * `_count.likes`) and summed them in JavaScript. That transferred the user's entire post
 * history to compute one integer.
 */
export const findActivity = async (userId: string): Promise<UserActivity> => {
  const [counts, likesReceived] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: { _count: { select: { posts: true, following: true, followers: true } } },
    }),
    db.like.count({ where: { post: { authorId: userId } } }),
  ]);

  return {
    postCount: counts?._count.posts ?? 0,
    followingCount: counts?._count.following ?? 0,
    followerCount: counts?._count.followers ?? 0,
    likesReceived,
  };
};

/** Username for a user id, used to target cache revalidation at their profile route. */
export const findUsernameById = async (userId: string): Promise<string | null> => {
  const user = await db.user.findUnique({ where: { id: userId }, select: { username: true } });
  return user?.username ?? null;
};
