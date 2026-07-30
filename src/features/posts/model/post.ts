/**
 * Post domain model.
 *
 * This is the contract between the data layer and the UI, and it exists because the
 * previous code had none: `PostCard` typed its own props as
 * `Awaited<ReturnType<typeof getPosts>>[number]`, which made the Prisma query shape the
 * UI's interface. Changing a `select` silently changed every consumer, and the UI ended
 * up carrying database concerns — most visibly a raw `dbUserId` prop that each call site
 * had to supply correctly, and one of them did not.
 *
 * Two properties are computed on the server and shipped as booleans:
 *
 *   `viewerHasLiked` — previously derived on the client from a full `likes[]` array, which
 *     meant transferring every like on every post to answer one yes/no question.
 *   `viewerIsAuthor` — previously `dbUserId === post.author.id`, compared against a prop
 *     the caller passed by hand. The profile page passed the *profile owner's* id instead
 *     of the viewer's, so the delete button rendered on posts the viewer did not own and
 *     the like state reflected the wrong person. Making the server answer the question
 *     removes the entire class of bug: there is no id for a caller to get wrong.
 */

export interface PostAuthor {
  readonly id: string;
  readonly username: string;
  readonly name: string | null;
  readonly image: string | null;
}

export interface Post {
  readonly id: string;
  readonly content: string | null;
  readonly imageUrl: string | null;
  readonly createdAt: Date;
  readonly author: PostAuthor;
  readonly likeCount: number;
  readonly commentCount: number;
  readonly viewerHasLiked: boolean;
  readonly viewerIsAuthor: boolean;
}

export interface PostComment {
  readonly id: string;
  readonly content: string;
  readonly createdAt: Date;
  readonly author: PostAuthor;
}

// ── Mappers ──────────────────────────────────────────────────────────────────
// Structural types rather than imports of Prisma's generated payload types. This keeps
// the model layer free of a Prisma dependency (so it is importable from client
// components and testable without a database) while the compiler still verifies at the
// repository call site that the row actually satisfies the shape.

interface PostRow {
  readonly id: string;
  readonly content: string | null;
  readonly image: string | null;
  readonly createdAt: Date;
  readonly authorId: string;
  readonly author: PostAuthor;
  readonly _count: { readonly likes: number; readonly comments: number };
  /** Present only when the query was viewer-scoped; filtered to the viewer, max one row. */
  readonly likes?: readonly { readonly userId: string }[];
}

export const toPost = (row: PostRow, viewerId: string | null): Post => ({
  id: row.id,
  content: row.content,
  imageUrl: row.image,
  createdAt: row.createdAt,
  author: row.author,
  likeCount: row._count.likes,
  commentCount: row._count.comments,
  // The query already filtered `likes` to the viewer, so a non-empty array *is* the answer.
  viewerHasLiked: (row.likes?.length ?? 0) > 0,
  viewerIsAuthor: viewerId !== null && row.authorId === viewerId,
});

interface CommentRow {
  readonly id: string;
  readonly content: string;
  readonly createdAt: Date;
  readonly author: PostAuthor;
}

export const toPostComment = (row: CommentRow): PostComment => ({
  id: row.id,
  content: row.content,
  createdAt: row.createdAt,
  author: row.author,
});

/** Display name with a guaranteed non-empty fallback; `name` is optional in the schema. */
export const authorDisplayName = (author: PostAuthor): string => author.name ?? author.username;
