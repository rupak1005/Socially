import "server-only";

import { cache } from "react";

import { auth, currentUser } from "@clerk/nextjs/server";

import { errors } from "@/server/action/result";
import { db } from "@/server/db/client";

/**
 * The "viewer" — the authenticated user as this application knows them.
 *
 * A deliberately narrow type. Clerk's user object and the Prisma `User` row both carry
 * far more than authorisation decisions need (notably `email`), and every field exposed
 * here is a field that can accidentally reach a client component. Handlers get exactly
 * the identifiers they need to scope a query.
 */
export interface Viewer {
  /** Primary key in our database. This is what every ownership check compares against. */
  readonly id: string;
  readonly clerkId: string;
  readonly username: string;
  readonly name: string | null;
  readonly image: string | null;
}

const viewerSelect = {
  id: true,
  clerkId: true,
  username: true,
  name: true,
  image: true,
} as const;

/**
 * Resolves the current viewer, or `null` when signed out.
 *
 * Wrapped in React's `cache()`, which memoises per request. This matters concretely: a
 * single page render previously performed four independent lookups of the same user —
 * `syncUser()` in the navbar, `getUserByClerkId()` in the sidebar, `getDbUserId()` in the
 * page, and `getUserStats()` — because each helper resolved the user itself. They now
 * collapse to one query per request, and the cache is per-request so there is no risk of
 * one user's identity leaking into another's render.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  // `auth()` reads the verified session token; it does not call Clerk's API.
  const { userId: clerkId } = await auth();
  if (!clerkId) return null;

  const existing = await db.user.findUnique({ where: { clerkId }, select: viewerSelect });
  if (existing) return existing;

  // First request after sign-up: the Clerk account exists but our row does not.
  return provisionViewer(clerkId);
});

/**
 * Asserts an authenticated viewer.
 *
 * The return type is non-nullable, so a handler that calls this cannot accidentally
 * proceed with `viewer.id` possibly `undefined`. `defineAction` calls it automatically
 * for `auth: "required"` actions, which is what makes the guard structural rather than
 * something each author has to remember.
 */
export const requireViewer = async (): Promise<Viewer> => {
  const viewer = await getViewer();
  if (!viewer) throw errors.unauthenticated();
  return viewer;
};

/**
 * Just-in-time provisioning of the local user row for a Clerk account.
 *
 * Two problems with the original `syncUser()` this addresses:
 *
 *   1. It ran on *every* request from the navbar's render path — a blocking `currentUser()`
 *      call to Clerk's API plus a database read on every page view, cached by nothing.
 *      Provisioning is now attempted only when the row is genuinely absent.
 *   2. It used `findUnique` then `create`, which has a race window: two concurrent first
 *      requests (a page and a prefetch, say) both see no row and both insert, and one
 *      fails on the unique constraint. `upsert` makes it idempotent.
 *
 * In production this belongs in a Clerk `user.created` webhook so the row exists before
 * the first request; JIT provisioning is the self-contained equivalent and remains a
 * correct fallback even with a webhook in place (webhooks can be delayed or dropped).
 */
const provisionViewer = async (clerkId: string): Promise<Viewer | null> => {
  const clerkUser = await currentUser();
  if (!clerkUser) return null;

  const email = clerkUser.emailAddresses[0]?.emailAddress;
  // No verified email means no way to derive a stable identity; refuse rather than guess.
  if (!email) return null;

  const name = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim();

  return db.user.upsert({
    where: { clerkId },
    update: {},
    create: {
      clerkId,
      email,
      username: await allocateUsername(clerkUser.username ?? localPartOf(email)),
      name: name.length > 0 ? name : null,
      image: clerkUser.imageUrl,
    },
    select: viewerSelect,
  });
};

const localPartOf = (email: string): string => email.split("@")[0] ?? "user";

/**
 * Finds a free username derived from `preferred`.
 *
 * `username` is `@unique`, and deriving it from an email local part collides often in
 * practice (`alex@gmail.com` and `alex@work.com` both want `alex`). The original code
 * would throw a Prisma unique-constraint error and swallow it in a `catch`, leaving the
 * user with no row at all and a silently broken session.
 *
 * Bounded to a handful of attempts, then falls back to a random suffix, so this always
 * terminates. Still technically racy under exact concurrency, which is why the caller
 * uses `upsert` — the constraint remains the source of truth.
 */
const USERNAME_ATTEMPTS = 5;

const allocateUsername = async (preferred: string): Promise<string> => {
  const base = normaliseUsername(preferred);

  for (let attempt = 0; attempt < USERNAME_ATTEMPTS; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}${attempt + 1}`;
    const taken = await db.user.findUnique({
      where: { username: candidate },
      select: { id: true },
    });
    if (!taken) return candidate;
  }

  return `${base}${Math.random().toString(36).slice(2, 8)}`;
};

/** Usernames appear in URLs, so restrict them to characters that need no encoding. */
const USERNAME_MAX_LENGTH = 24;

const normaliseUsername = (value: string): string => {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, USERNAME_MAX_LENGTH);

  return cleaned.length >= 3 ? cleaned : `user${Math.random().toString(36).slice(2, 8)}`;
};
