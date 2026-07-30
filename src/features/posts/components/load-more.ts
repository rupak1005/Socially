"use server";

import {
  fetchFeed,
  fetchPostsByAuthor,
  fetchPostsLikedBy,
} from "@/features/posts/api/post.actions";
import type { Post } from "@/features/posts/model/post";
import type { ActionResult } from "@/server/action/result";
import type { Page } from "@/server/db/pagination";

/**
 * Pagers passed to `PostList` as props.
 *
 * These exist because a function crossing the Server → Client boundary as a prop must be a
 * Server Action reference; an ordinary closure is not serialisable. Declaring them in a
 * `"use server"` module gives `PostList` a `(cursor) => Promise<ActionResult<Page<Post>>>` it
 * can call directly, which is what lets one list component serve the feed, the profile posts
 * tab and the profile likes tab without knowing which it is rendering.
 *
 * The list-scoped variants take their scope as a *leading* parameter so the caller can supply
 * it with `.bind(null, id)` — Next serialises bound arguments alongside the action reference,
 * which is the supported way to partially apply a Server Action.
 */

// Declared `async` (rather than returning the promise directly) because Next's `"use server"`
// transform statically requires every export to be an async function.

export async function loadMoreFeed(cursor: string): Promise<ActionResult<Page<Post>>> {
  return fetchFeed({ cursor });
}

export async function loadMoreAuthorPosts(
  authorId: string,
  cursor: string,
): Promise<ActionResult<Page<Post>>> {
  return fetchPostsByAuthor({ authorId, cursor });
}

export async function loadMoreLikedPosts(
  userId: string,
  cursor: string,
): Promise<ActionResult<Page<Post>>> {
  return fetchPostsLikedBy({ userId, cursor });
}
