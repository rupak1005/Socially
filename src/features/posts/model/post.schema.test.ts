import { describe, expect, it } from "vitest";

import {
  COMMENT_CONTENT_MAX_LENGTH,
  createCommentInput,
  createPostInput,
  POST_CONTENT_MAX_LENGTH,
} from "./post.schema";

describe("createPostInput", () => {
  it("rejects a post with neither text nor an image", () => {
    // The original enforced this only through the submit button's `disabled` attribute, which a
    // direct server-action call bypasses entirely.
    expect(createPostInput.safeParse({ content: "", imageUrl: null }).success).toBe(false);
    expect(createPostInput.safeParse({ content: "   ", imageUrl: null }).success).toBe(false);
  });

  it("accepts text only, and trims it", () => {
    const result = createPostInput.parse({ content: "  hello  ", imageUrl: null });
    expect(result.content).toBe("hello");
  });

  it("accepts an image with no text", () => {
    const result = createPostInput.parse({
      content: "",
      imageUrl: "https://abc123.ufs.sh/f/somekey",
    });
    expect(result.imageUrl).toBe("https://abc123.ufs.sh/f/somekey");
  });

  it("rejects content over the limit", () => {
    const tooLong = "x".repeat(POST_CONTENT_MAX_LENGTH + 1);
    expect(createPostInput.safeParse({ content: tooLong, imageUrl: null }).success).toBe(false);
  });

  it("accepts content exactly at the limit", () => {
    const exact = "x".repeat(POST_CONTENT_MAX_LENGTH);
    expect(createPostInput.safeParse({ content: exact, imageUrl: null }).success).toBe(true);
  });

  /**
   * The host allowlist is the security-relevant assertion in this file.
   *
   * `image` was previously an arbitrary caller-supplied string that was persisted and then
   * rendered as an image source — so the posts table could be made to point at any origin on the
   * internet, turning the feed into a request beacon for a third party.
   */
  describe("image host pinning", () => {
    it.each([
      ["https://evil.example.com/tracker.gif"],
      ["http://abc123.ufs.sh/f/key"], // http, not https
      ["https://ufs.sh.evil.com/f/key"], // suffix-confusion attempt
      ["https://utfs.io.evil.com/f/key"],
      ["javascript:alert(1)"],
      ["//abc123.ufs.sh/f/key"], // protocol-relative
    ])("rejects %s", (imageUrl) => {
      expect(createPostInput.safeParse({ content: "hi", imageUrl }).success).toBe(false);
    });

    it.each([["https://abc123.ufs.sh/f/key"], ["https://utfs.io/f/key"]])(
      "accepts %s",
      (imageUrl) => {
        expect(createPostInput.safeParse({ content: "hi", imageUrl }).success).toBe(true);
      },
    );
  });

  it("normalises an empty image field to null rather than storing an empty string", () => {
    expect(createPostInput.parse({ content: "hi", imageUrl: "" }).imageUrl).toBeNull();
    expect(createPostInput.parse({ content: "hi", imageUrl: undefined }).imageUrl).toBeNull();
  });
});

describe("createCommentInput", () => {
  it("requires a valid cuid post id, so a malformed id never reaches a query", () => {
    expect(createCommentInput.safeParse({ postId: "not-an-id", content: "hi" }).success).toBe(
      false,
    );
  });

  it("rejects empty content", () => {
    expect(
      createCommentInput.safeParse({ postId: "clx1234567890abcdefghijk", content: "   " }).success,
    ).toBe(false);
  });

  it("rejects content over the limit", () => {
    expect(
      createCommentInput.safeParse({
        postId: "clx1234567890abcdefghijk",
        content: "x".repeat(COMMENT_CONTENT_MAX_LENGTH + 1),
      }).success,
    ).toBe(false);
  });
});
