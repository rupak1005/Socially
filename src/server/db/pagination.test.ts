import { describe, expect, it } from "vitest";

import { buildPage, cursorArgs, mapPage, MAX_PAGE_SIZE, paginationInput } from "./pagination";

/**
 * The over-fetch-by-one trick (`take: limit + 1`) is how "is there another page?" is answered
 * without a second `count` query, and it is exactly the kind of arithmetic that is off by one in
 * production for a week before anyone notices — the symptom is a "Load more" button that either
 * never disappears or hides the last page.
 */
describe("buildPage", () => {
  const rows = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `id-${i}` }));

  it("reports no next page when the result is short", () => {
    expect(buildPage(rows(3), 5)).toEqual({ items: rows(3), nextCursor: null });
  });

  it("reports no next page when the result exactly fills the page", () => {
    // The boundary case: 5 rows for a limit of 5 means the table had exactly 5 left.
    const page = buildPage(rows(5), 5);
    expect(page.items).toHaveLength(5);
    expect(page.nextCursor).toBeNull();
  });

  it("trims the sentinel row and returns the last kept id as the cursor", () => {
    const page = buildPage(rows(6), 5);
    expect(page.items).toHaveLength(5);
    // Crucially the cursor is the last *kept* row, not the sentinel — using the sentinel would
    // silently skip one item on every page boundary.
    expect(page.nextCursor).toBe("id-4");
  });

  it("handles an empty result", () => {
    expect(buildPage([], 10)).toEqual({ items: [], nextCursor: null });
  });
});

describe("cursorArgs", () => {
  it("omits cursor and skip on the first page", () => {
    expect(cursorArgs({ limit: 10 })).toEqual({ take: 11 });
  });

  it("skips the cursor row itself on subsequent pages", () => {
    // Without `skip: 1` the cursor row is returned again as the first item of the next page.
    expect(cursorArgs({ cursor: "abc", limit: 10 })).toEqual({
      take: 11,
      cursor: { id: "abc" },
      skip: 1,
    });
  });
});

describe("paginationInput", () => {
  it("defaults the limit so an omitted value cannot mean unbounded", () => {
    expect(paginationInput.parse({}).limit).toBeGreaterThan(0);
  });

  it("rejects a limit above the maximum instead of clamping silently", () => {
    // Rejecting rather than clamping is deliberate: a client asking for 10,000 rows has a bug,
    // and silently serving 50 hides it.
    expect(paginationInput.safeParse({ limit: MAX_PAGE_SIZE + 1 }).success).toBe(false);
  });

  it("rejects non-integer and non-positive limits", () => {
    expect(paginationInput.safeParse({ limit: 0 }).success).toBe(false);
    expect(paginationInput.safeParse({ limit: 2.5 }).success).toBe(false);
  });

  it("rejects an over-long cursor", () => {
    expect(paginationInput.safeParse({ cursor: "x".repeat(65) }).success).toBe(false);
  });
});

describe("mapPage", () => {
  it("maps items and preserves the cursor", () => {
    const mapped = mapPage({ items: [{ id: "a" }], nextCursor: "a" }, (item) => item.id);
    expect(mapped).toEqual({ items: ["a"], nextCursor: "a" });
  });
});
