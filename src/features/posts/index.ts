/**
 * Public surface of the posts feature.
 *
 * Feature slices are consumed through this entry point only; reaching into
 * `features/posts/api/*` or `features/posts/components/*` from another slice is a lint
 * error (see `eslint.config.mjs`). Keeping the boundary explicit is what lets internals be
 * reorganised without an audit of every importer, and it makes the dependency graph
 * legible: the imports in a route file describe exactly which features that route uses.
 */

export { PostCard } from "./components/post-card";
export { PostComposer } from "./components/post-composer";
export { PostList } from "./components/post-list";
export { PostFeedSkeleton } from "./components/post-skeleton";

export type { Post, PostAuthor, PostComment } from "./model/post";
export { authorDisplayName } from "./model/post";

export {
  fetchFeed,
  fetchPostsByAuthor,
  fetchPostsLikedBy,
  getAuthorPostsPage,
  getFeedPage,
  getLikedPostsPage,
} from "./api/post.actions";
