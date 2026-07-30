import { z } from "zod";

/**
 * Cursor pagination.
 *
 * The original queries had no bound at all: `getPosts()` selected every post in the
 * table with every comment on each of them, and `getAllUsers()` selected every user.
 * Both are fine with 20 rows and fatal with 20,000 — the failure arrives as a timeout in
 * production, not as an error in review.
 *
 * Cursor (keyset) rather than offset pagination, for two reasons that matter here:
 *   - Correctness. In a feed ordered by `createdAt desc`, a post created between page 1
 *     and page 2 shifts every subsequent row, so offset paging duplicates and skips
 *     items. A cursor anchors to a position in the ordering, so inserts do not disturb it.
 *   - Cost. `OFFSET n` makes the database walk and discard n rows; a cursor is an index
 *     seek. Page 50 costs the same as page 1.
 *
 * Prisma expresses this as `cursor` + `skip: 1` (skip the cursor row itself).
 */

export const DEFAULT_PAGE_SIZE = 15;
export const MAX_PAGE_SIZE = 50;

/**
 * Shared input fragment for paginated actions.
 *
 * `limit` is clamped server-side and never trusted from the client — an unclamped
 * `take` is a trivial way to turn a paginated endpoint back into an unbounded one.
 */
export const paginationInput = z.object({
  cursor: z.string().min(1).max(64).optional(),
  limit: z.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export type PaginationInput = z.infer<typeof paginationInput>;

export interface Page<TItem> {
  readonly items: readonly TItem[];
  /** Cursor for the next page, or `null` when the end has been reached. */
  readonly nextCursor: string | null;
}

/**
 * Prisma arguments for a cursor query.
 *
 * Takes `limit + 1` rows — the extra row is how we know whether a further page exists
 * without issuing a second `count` query. `buildPage` then discards it.
 */
export const cursorArgs = ({ cursor, limit }: PaginationInput) => ({
  take: limit + 1,
  ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
});

/**
 * Splits an over-fetched result into a page plus its next cursor.
 *
 * Kept free of Prisma and of any particular row type so it can be unit tested directly,
 * which is where the off-by-one risk in this pattern actually lives.
 */
export const buildPage = <TItem extends { readonly id: string }>(
  rows: readonly TItem[],
  limit: number,
): Page<TItem> => {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;

  return {
    items,
    nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null,
  };
};

/** Maps a page's items while preserving its cursor. */
export const mapPage = <TIn, TOut>(page: Page<TIn>, map: (item: TIn) => TOut): Page<TOut> => ({
  items: page.items.map(map),
  nextCursor: page.nextCursor,
});
