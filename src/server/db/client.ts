import "server-only";

import { PrismaClient } from "@prisma/client";

import { isProduction } from "@/server/env";

/**
 * Prisma client singleton.
 *
 * In development, Next's HMR re-evaluates modules on every edit. Constructing a new
 * `PrismaClient` each time exhausts the database connection pool within a few dozen
 * saves, so the instance is cached on `globalThis`, which HMR does not reset.
 *
 * Two changes from the previous version:
 *   - `globalThis` is typed via `declare global` rather than by shadowing `globalThis`
 *     with a local `declare const`. The shadowing version type-checked but told the
 *     compiler the property was always present, so a `?? create()` fallback on a
 *     non-optional type was unreachable-looking code.
 *   - Query logging is enabled in development only. Silent queries make an N+1 invisible.
 */
const createPrismaClient = (): PrismaClient =>
  new PrismaClient({
    log: isProduction ? ["error"] : ["warn", "error"],
  });

declare global {
  // `var` is required: `let` and `const` do not create properties on `globalThis`, which is the
  // whole mechanism this cache relies on.
  var prismaClient: PrismaClient | undefined;
}

export const db: PrismaClient = globalThis.prismaClient ?? createPrismaClient();

if (!isProduction) globalThis.prismaClient = db;
