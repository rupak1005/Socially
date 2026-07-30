import "server-only";

import type { Prisma } from "@prisma/client";

import { toPost, toPostComment, type Post, type PostComment } from "@/features/posts/model/post";
import { errors } from "@/server/action/result";
import { db } from "@/server/db/client";
import {
  buildPage,
  cursorArgs,
  mapPage,
  type Page,
  type PaginationInput,
} from "@/server/db/pagination";
import { commentSelect, postSelect, viewerLikeSelect } from "@/server/db/selectors";

/**
 * Post data access.
 *
 * The repository owns queries and mapping, and nothing else — no `auth()`, no
 * `revalidatePath`, no `try/catch` that swallows failures into an empty array. Those are
 * the action layer's job. Keeping them out means a failed query *throws*, so a database
 * outage surfaces as an error boundary rather than as a permanently empty feed, which is
 * what the original `catch { return [] }` pattern produced: an app that looked fine and
 * showed nothing.
 *
 * Authorisation is enforced here as a query *predicate* rather than a post-hoc check
 * (`assertPostOwnedBy` below). A `deleteMany({ where: { id, authorId } })` cannot delete
 * someone else's row even if a guard above it is removed, which is a stronger guarantee
 * than an `if` statement.
 */

/**
 * Composes the viewer-scoped like lookup into the shared post selector.
 *
 * For a signed-out viewer the `likes` relation is omitted entirely — the answer is known
 * to be `false`, so the join is skipped rather than fetched and discarded.
 */
const selectFor = (viewerId: string | null) =>
  ({
    ...postSelect,
    ...(viewerId ? { likes: viewerLikeSelect(viewerId) } : {}),
  }) satisfies Prisma.PostSelect;

/**
 * `createdAt desc, id desc` — `createdAt` alone is not a stable sort. Two posts created
 * in the same millisecond (a seed script, a burst) would order arbitrarily between
 * queries, and an unstable sort makes cursor pagination skip or repeat rows. `id` breaks
 * the tie deterministically.
 */
const NEWEST_FIRST = [
  { createdAt: "desc" },
  { id: "desc" },
] satisfies Prisma.PostOrderByWithRelationInput[];

const listPosts = async (
  where: Prisma.PostWhereInput,
  viewerId: string | null,
  pagination: PaginationInput,
): Promise<Page<Post>> => {
  const rows = await db.post.findMany({
    where,
    select: selectFor(viewerId),
    orderBy: NEWEST_FIRST,
    ...cursorArgs(pagination),
  });

  return mapPage(buildPage(rows, pagination.limit), (row) => toPost(row, viewerId));
};

/** The home feed: every post, newest first. */
export const findFeed = (
  viewerId: string | null,
  pagination: PaginationInput,
): Promise<Page<Post>> => listPosts({}, viewerId, pagination);

/** A user's own posts — the "Posts" profile tab. */
export const findPostsByAuthor = (
  authorId: string,
  viewerId: string | null,
  pagination: PaginationInput,
): Promise<Page<Post>> => listPosts({ authorId }, viewerId, pagination);

/** Posts a user has liked — the "Likes" profile tab. */
export const findPostsLikedBy = (
  userId: string,
  viewerId: string | null,
  pagination: PaginationInput,
): Promise<Page<Post>> => listPosts({ likes: { some: { userId } } }, viewerId, pagination);

/**
 * Comments for one post, oldest first (a thread reads chronologically).
 *
 * Fetched on demand instead of being included with every post in the feed. The previous
 * feed query eagerly loaded every comment and every comment author for every post, then
 * used only `comments.length`, so the payload grew as O(posts x comments) while the count
 * it needed was already available as an aggregate.
 */
export const findComments = async (postId: string): Promise<readonly PostComment[]> => {
  const rows = await db.comment.findMany({
    where: { postId },
    select: commentSelect,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });

  return rows.map(toPostComment);
};

export const createPost = async (
  authorId: string,
  data: { content: string; imageUrl: string | null },
): Promise<Post> => {
  const row = await db.post.create({
    data: {
      authorId,
      // Store `null`, not `""`, for an image-only post: an empty string is a value that
      // renders as an empty paragraph, whereas `null` means "absent".
      content: data.content.length > 0 ? data.content : null,
      image: data.imageUrl,
    },
    select: selectFor(authorId),
  });

  return toPost(row, authorId);
};

/**
 * Deletes a post the viewer owns, returning whether anything was removed.
 *
 * `authorId` is part of the `where` clause, so this is incapable of deleting another
 * user's post — authorisation is a property of the query, not of a preceding `if`. The
 * original implementation happened to be safe only by accident: it compared
 * `post.authorId !== userId` where `userId` could be `null`, and `x !== null` is true for
 * every real id, so the unauthenticated case fell through to "Unauthorized" by luck
 * rather than by design.
 */
export const deleteOwnPost = async (postId: string, authorId: string): Promise<boolean> => {
  const { count } = await db.post.deleteMany({ where: { id: postId, authorId } });
  return count > 0;
};

/**
 * Toggles the viewer's like and returns the resulting state.
 *
 * The `like` row and the author's notification are written in one transaction: a like
 * that is recorded without its notification, or a notification for a like that failed,
 * are both states the UI cannot recover from. No self-notification — being told you
 * liked your own post is noise.
 */
export const toggleLike = async (
  postId: string,
  viewerId: string,
): Promise<{ liked: boolean; likeCount: number }> => {
  const post = await db.post.findUnique({ where: { id: postId }, select: { authorId: true } });
  if (!post) throw errors.notFound("That post");

  const existing = await db.like.findUnique({
    where: { userId_postId: { userId: viewerId, postId } },
    select: { id: true },
  });

  if (existing) {
    await db.like.delete({ where: { userId_postId: { userId: viewerId, postId } } });
  } else {
    await db.$transaction(async (tx) => {
      await tx.like.create({ data: { userId: viewerId, postId } });

      if (post.authorId !== viewerId) {
        await tx.notification.create({
          data: { type: "LIKE", userId: post.authorId, creatorId: viewerId, postId },
        });
      }
    });
  }

  // Read the count back rather than adjusting the client's number, so concurrent likes
  // from other users are reflected instead of overwritten.
  const likeCount = await db.like.count({ where: { postId } });

  return { liked: !existing, likeCount };
};

export const createComment = async (
  postId: string,
  authorId: string,
  content: string,
): Promise<PostComment> => {
  const post = await db.post.findUnique({ where: { id: postId }, select: { authorId: true } });
  if (!post) throw errors.notFound("That post");

  return db.$transaction(async (tx) => {
    const comment = await tx.comment.create({
      data: { postId, authorId, content },
      select: commentSelect,
    });

    if (post.authorId !== authorId) {
      await tx.notification.create({
        data: {
          type: "COMMENT",
          userId: post.authorId,
          creatorId: authorId,
          postId,
          commentId: comment.id,
        },
      });
    }

    return toPostComment(comment);
  });
};

/** Author's username, used to target cache revalidation at their profile route. */
export const findPostAuthorUsername = async (postId: string): Promise<string | null> => {
  const post = await db.post.findUnique({
    where: { id: postId },
    select: { author: { select: { username: true } } },
  });

  return post?.author.username ?? null;
};
