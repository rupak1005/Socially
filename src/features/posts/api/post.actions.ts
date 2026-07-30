"use server";

import * as repository from "@/features/posts/api/post.repository";
import type { Post, PostComment } from "@/features/posts/model/post";
import {
  createCommentInput,
  createPostInput,
  postIdInput,
} from "@/features/posts/model/post.schema";
import { entityId } from "@/lib/schema";
import { defineAction } from "@/server/action/define-action";
import { errors } from "@/server/action/result";
import { getViewer } from "@/server/auth/viewer";
import { revalidatePost } from "@/server/cache";
import { paginationInput, type Page } from "@/server/db/pagination";

/**
 * Post server actions.
 *
 * Everything exported from this module is a public HTTP endpoint. Each one therefore
 * declares its auth posture and its input schema, and `defineAction` enforces both before
 * the handler runs — see `src/server/action/define-action.ts` for why that is structural
 * rather than conventional.
 *
 * The layering: actions do auth, validation and cache invalidation; the repository does
 * queries. Neither does the other's job.
 */

/**
 * Feed page. `auth: "optional"` — signed-out visitors get the feed with like state absent
 * rather than an error, which is what makes the landing page useful before sign-up.
 */
export const fetchFeed = defineAction({
  name: "posts.feed",
  auth: "optional",
  input: paginationInput,
  handler: ({ input, ctx }): Promise<Page<Post>> =>
    repository.findFeed(ctx.viewer?.id ?? null, input),
});

export const fetchPostsByAuthor = defineAction({
  name: "posts.byAuthor",
  auth: "optional",
  input: paginationInput.extend({ authorId: entityId }),
  handler: ({ input, ctx }): Promise<Page<Post>> =>
    repository.findPostsByAuthor(input.authorId, ctx.viewer?.id ?? null, input),
});

export const fetchPostsLikedBy = defineAction({
  name: "posts.likedBy",
  auth: "optional",
  input: paginationInput.extend({ userId: entityId }),
  handler: ({ input, ctx }): Promise<Page<Post>> =>
    repository.findPostsLikedBy(input.userId, ctx.viewer?.id ?? null, input),
});

/**
 * Comments for one post, loaded when the thread is expanded.
 *
 * Public data, so `auth: "optional"`. Splitting this out of the feed query is what removed
 * the O(posts x comments) payload described in the repository.
 */
export const fetchComments = defineAction({
  name: "posts.comments",
  auth: "optional",
  input: postIdInput,
  handler: ({ input }): Promise<readonly PostComment[]> => repository.findComments(input.postId),
});

export const createPost = defineAction({
  name: "posts.create",
  auth: "required",
  input: createPostInput,
  rateLimit: "write",
  handler: async ({ input, ctx }): Promise<Post> => {
    const post = await repository.createPost(ctx.viewer.id, input);
    revalidatePost(ctx.viewer.username);
    return post;
  },
});

/**
 * Deletes the viewer's own post.
 *
 * Ownership is enforced inside the repository as a `where` predicate, so the returned
 * `false` covers both "no such post" and "not yours" — and deliberately does not
 * distinguish them. Telling a caller "that post exists but is not yours" confirms the
 * existence of a row they have no right to know about.
 */
export const deletePost = defineAction({
  name: "posts.delete",
  auth: "required",
  input: postIdInput,
  rateLimit: "write",
  handler: async ({ input, ctx }): Promise<{ deleted: true }> => {
    const deleted = await repository.deleteOwnPost(input.postId, ctx.viewer.id);
    if (!deleted) throw errors.notFound("That post");

    revalidatePost(ctx.viewer.username);
    return { deleted: true };
  },
});

/**
 * Toggles a like and returns authoritative state.
 *
 * Returning `{ liked, likeCount }` rather than `{ success: true }` is what lets the client
 * reconcile its optimistic update against the server instead of guessing. The original
 * returned no state at all, so a concurrent like by another user would leave the visible
 * count permanently wrong.
 *
 * Note the absence of `revalidatePost` here: a like changes one number that the response
 * already carries, so invalidating the whole feed route would discard the user's scroll
 * position and re-render every post to update a counter the client can update itself.
 */
export const toggleLike = defineAction({
  name: "posts.toggleLike",
  auth: "required",
  input: postIdInput,
  rateLimit: "toggle",
  handler: ({ input, ctx }): Promise<{ liked: boolean; likeCount: number }> =>
    repository.toggleLike(input.postId, ctx.viewer.id),
});

export const createComment = defineAction({
  name: "posts.createComment",
  auth: "required",
  input: createCommentInput,
  rateLimit: "write",
  handler: async ({ input, ctx }): Promise<PostComment> => {
    const comment = await repository.createComment(input.postId, ctx.viewer.id, input.content);

    // The comment count is rendered on the post author's profile as well as the feed, so
    // both are invalidated — this is the bug the single `revalidatePath("/")` caused.
    revalidatePost(await repository.findPostAuthorUsername(input.postId));

    return comment;
  },
});

/**
 * Server-side read used by React Server Components.
 *
 * Distinct from `fetchFeed` on purpose. An RSC is already inside a trusted, authenticated
 * server render: it does not need the rate limit, the `unknown` input, or the result
 * envelope, and forcing it through them would mean every page had to narrow `ok` before it
 * could render. The action wrapper exists for the *client* boundary; this is the direct
 * path for the server one. Both funnel into the same repository, so there is one query.
 */
export const getFeedPage = async (limit?: number): Promise<Page<Post>> => {
  const viewer = await getViewer();
  const pagination = paginationInput.parse(limit === undefined ? {} : { limit });
  return repository.findFeed(viewer?.id ?? null, pagination);
};

export const getAuthorPostsPage = async (authorId: string, limit?: number): Promise<Page<Post>> => {
  const viewer = await getViewer();
  const pagination = paginationInput.parse(limit === undefined ? {} : { limit });
  return repository.findPostsByAuthor(authorId, viewer?.id ?? null, pagination);
};

export const getLikedPostsPage = async (userId: string, limit?: number): Promise<Page<Post>> => {
  const viewer = await getViewer();
  const pagination = paginationInput.parse(limit === undefined ? {} : { limit });
  return repository.findPostsLikedBy(userId, viewer?.id ?? null, pagination);
};
