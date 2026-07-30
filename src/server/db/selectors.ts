import "server-only";

import type { Prisma } from "@prisma/client";

/**
 * Shared Prisma selectors.
 *
 * Every query in the app used to inline its own `select`/`include`. One 30-line post
 * include block was duplicated verbatim four times across two files, which meant a
 * field added to the feed silently failed to appear on the profile tabs. Declaring the
 * shapes once makes that impossible.
 *
 * `satisfies` (rather than a type annotation) is deliberate: it validates the object
 * against Prisma's generated types while preserving the exact literal shape, so the
 * return type of a query using the selector stays fully narrowed instead of widening
 * to `PostSelect`.
 *
 * These are the only place raw Prisma shapes appear. Repositories map them into domain
 * types before anything above them sees a row, so no UI component ends up typed as
 * `Awaited<ReturnType<typeof someQuery>>` — which is what previously made the database
 * schema the de facto UI contract.
 */

/** The minimum needed to render an author byline or avatar. Never includes `email`. */
export const authorSelect = {
  id: true,
  name: true,
  username: true,
  image: true,
} satisfies Prisma.UserSelect;

/**
 * Post shape for feeds and profile tabs.
 *
 * Two deliberate omissions from the original:
 *   - Comments are NOT included. The old query eagerly loaded every comment (with every
 *     comment author) for every post in the feed, then rendered only `comments.length`.
 *     Payload grew as O(posts x comments) and the `_count.comments` it also fetched went
 *     unused. Comments are now fetched on disclosure.
 *   - `likes` is fetched filtered to the viewer only (see `viewerLikeSelect`), rather
 *     than pulling every like row to compute a boolean client-side.
 */
export const postSelect = {
  id: true,
  content: true,
  image: true,
  createdAt: true,
  authorId: true,
  author: { select: authorSelect },
  _count: { select: { likes: true, comments: true } },
} satisfies Prisma.PostSelect;

/**
 * Viewer-scoped like lookup, composed into `postSelect` at query time.
 *
 * Filtering in the database and taking at most one row turns "has the viewer liked
 * this?" into a bounded index probe instead of transferring the entire like set. For an
 * anonymous viewer the repository omits this entirely — the answer is known to be false,
 * so the join is skipped.
 */
export const viewerLikeSelect = (viewerId: string) =>
  ({
    where: { userId: viewerId },
    select: { userId: true },
    take: 1,
  }) satisfies Prisma.Post$likesArgs;

export const commentSelect = {
  id: true,
  content: true,
  createdAt: true,
  author: { select: authorSelect },
} satisfies Prisma.CommentSelect;

/** Profile header: public fields plus aggregate counts. `email` is never selected. */
export const profileSelect = {
  id: true,
  name: true,
  username: true,
  bio: true,
  image: true,
  location: true,
  website: true,
  createdAt: true,
  _count: { select: { followers: true, following: true, posts: true } },
} satisfies Prisma.UserSelect;

/** Directory/suggestion rows. Strictly narrower than `profileSelect`. */
export const userSummarySelect = {
  id: true,
  name: true,
  username: true,
  image: true,
  bio: true,
  createdAt: true,
  _count: { select: { followers: true } },
} satisfies Prisma.UserSelect;

export const notificationSelect = {
  id: true,
  type: true,
  read: true,
  createdAt: true,
  creator: { select: authorSelect },
  post: { select: { id: true, content: true, image: true } },
  comment: { select: { id: true, content: true } },
} satisfies Prisma.NotificationSelect;
