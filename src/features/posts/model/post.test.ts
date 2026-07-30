import { describe, expect, it } from "vitest";

import { authorDisplayName, toPost } from "./post";

const author = { id: "author-1", username: "ada", name: "Ada Lovelace", image: null };

const row = (overrides: Partial<Parameters<typeof toPost>[0]> = {}) => ({
  id: "post-1",
  content: "hello",
  image: null,
  createdAt: new Date("2024-01-01T00:00:00Z"),
  authorId: author.id,
  author,
  _count: { likes: 3, comments: 2 },
  ...overrides,
});

/**
 * `viewerIsAuthor` is the assertion that matters most here.
 *
 * The original passed a `dbUserId` prop into `PostCard` and compared it to `post.author.id` in the
 * component. The profile page passed the *profile owner's* id instead of the viewer's, so on
 * anyone else's profile every post looked like the viewer's own: the delete button rendered on
 * posts they did not own, and the like state showed the profile owner's likes.
 *
 * Resolving it on the server against the real session means the only way to get it wrong is to
 * break this function, which these cases pin down.
 */
describe("toPost — viewerIsAuthor", () => {
  it("is true when the viewer wrote the post", () => {
    expect(toPost(row(), author.id).viewerIsAuthor).toBe(true);
  });

  it("is false for a different viewer", () => {
    expect(toPost(row(), "someone-else").viewerIsAuthor).toBe(false);
  });

  it("is false for an anonymous viewer", () => {
    // Guards the original bug's mechanism: `post.authorId !== null` is true for every real id,
    // so a null-vs-id comparison must never resolve to "owner".
    expect(toPost(row(), null).viewerIsAuthor).toBe(false);
  });
});

describe("toPost — viewerHasLiked", () => {
  it("is true when the viewer-scoped like row is present", () => {
    expect(toPost(row({ likes: [{ userId: "viewer-1" }] }), "viewer-1").viewerHasLiked).toBe(true);
  });

  it("is false when the relation was fetched and came back empty", () => {
    expect(toPost(row({ likes: [] }), "viewer-1").viewerHasLiked).toBe(false);
  });

  it("is false when the relation was omitted entirely (anonymous viewer)", () => {
    // The repository skips the join for signed-out viewers, so `likes` is absent rather than
    // empty. `undefined` must read as "not liked", not throw.
    expect(toPost(row(), null).viewerHasLiked).toBe(false);
  });
});

describe("toPost — field mapping", () => {
  it("renames the database column to the domain name", () => {
    const post = toPost(row({ image: "https://utfs.io/f/key" }), null);
    expect(post.imageUrl).toBe("https://utfs.io/f/key");
    expect(post.likeCount).toBe(3);
    expect(post.commentCount).toBe(2);
  });
});

describe("authorDisplayName", () => {
  it("prefers the display name", () => {
    expect(authorDisplayName(author)).toBe("Ada Lovelace");
  });

  it("falls back to the username, since name is nullable", () => {
    expect(authorDisplayName({ ...author, name: null })).toBe("ada");
  });
});
