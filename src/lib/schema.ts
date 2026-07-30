import { z } from "zod";

/**
 * Shared schema fragments.
 */

/**
 * A database-generated entity id.
 *
 * Every model in `schema.prisma` uses `@default(cuid())`, which in Prisma 6 generates **CUID
 * v1**. So v1 is what is actually in the database and v1 is what must be validated — using
 * `z.cuid2()` here would reject every real id.
 *
 * Zod deprecates `z.cuid()` because CUID v1 embeds a timestamp and a machine fingerprint, which
 * leaks creation time and is weakly sequential. That is a fair criticism and it applies to this
 * schema: post ids disclose roughly when they were created. Migrating is a *database* change
 * (`@default(cuid(2))` plus a backfill), not a validation change, so it is recorded as known
 * technical debt in docs/ARCHITECTURE.md rather than papered over by loosening this to
 * `z.string()` — which would silently accept anything and lose the cheap rejection of malformed
 * ids before they reach a query.
 */
// eslint-disable-next-line @typescript-eslint/no-deprecated -- matches Prisma's cuid() v1 output; see note above.
export const entityId = z.cuid("Invalid identifier.");
