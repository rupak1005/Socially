import "server-only";

import { Prisma } from "@prisma/client";
import { z } from "zod";

import { getViewer, requireViewer, type Viewer } from "@/server/auth/viewer";
import { isProduction } from "@/server/env";
import { consume, RATE_LIMITS, type RateLimitName } from "@/server/rate-limit";

import {
  ActionException,
  ERROR_CODE,
  failure,
  success,
  type ActionResult,
  type FieldErrors,
} from "./result";

/**
 * The server-action boundary.
 *
 * ── Why this exists ─────────────────────────────────────────────────────────────
 * Every exported async function in a `"use server"` module is a public, unauthenticated
 * HTTP endpoint. The original code treated them as private module functions, and the
 * consequences were exactly what that mistake predicts:
 *
 *   - `getUserByClerkId(clerkId)` was exported from a `"use server"` file, took an
 *     attacker-supplied id, and returned the full user row *including `email`*. Any
 *     client could enumerate ids and harvest addresses. It existed only so the navbar
 *     could learn the signed-in user's own username.
 *   - `markNotificationsAsRead(ids)` performed an `updateMany` with no `auth()` call and
 *     no ownership predicate — any caller could mark anyone's notifications read.
 *   - `createPost(content, image)` accepted unbounded `content` and an arbitrary `image`
 *     string, persisted it, and later rendered it as an image source.
 *   - No mutation had a rate limit.
 *
 * A convention ("remember to call auth() first") cannot prevent this, because the bug
 * *is* a forgotten convention, and there is no way to grep for "actions missing a guard".
 *
 * ── How it prevents it ──────────────────────────────────────────────────────────
 * An action cannot be declared without stating its auth posture and its input schema.
 * The factory then runs, in fixed order:
 *
 *   1. rate limit  — keyed by viewer (or IP-less anonymous bucket) plus action name
 *   2. authenticate — `auth: "required"` rejects before the handler is reached
 *   3. validate     — `schema.safeParse`; the handler receives parsed, typed input
 *   4. execute      — with a typed context
 *   5. normalise    — every throw becomes a safe `ActionResult` failure envelope
 *
 * Because `Ctx<TAuth>["viewer"]` is `Viewer` when auth is required and `Viewer | null`
 * when it is optional, the *type system* enforces the guard: a handler declared
 * `auth: "optional"` cannot read `ctx.viewer.id` without narrowing.
 *
 * ── Alternative considered ──────────────────────────────────────────────────────
 * `next-safe-action` does this and more (middleware chains, `useAction`, optimistic
 * helpers). It is the right choice for a large team. Rejected here because ~90 lines
 * covers 11 mutations without adding a dependency whose abstractions would become the
 * thing under review, and because the inference below is precise enough that call sites
 * need no client-side runtime at all — a plain `await` and a narrow.
 */

type AuthMode = "required" | "optional";

/** Context handed to a handler. `viewer` is non-nullable exactly when auth is required. */
export interface ActionContext<TAuth extends AuthMode> {
  readonly viewer: TAuth extends "required" ? Viewer : Viewer | null;
}

interface ActionDefinition<TAuth extends AuthMode, TInput, TOutput> {
  /** Used for rate-limit keying and error logs. Should read like `posts.create`. */
  readonly name: string;
  readonly auth: TAuth;
  /**
   * Input schema. Actions with no input use `z.void()`, which keeps the produced
   * signature honest — a caller cannot pass an argument the handler will ignore.
   */
  readonly input: z.ZodType<TInput>;
  readonly rateLimit?: RateLimitName;
  readonly handler: (args: {
    readonly input: TInput;
    readonly ctx: ActionContext<TAuth>;
  }) => Promise<TOutput>;
}

/**
 * Builds a server action from a declaration.
 *
 * The returned function takes `unknown` on purpose: the argument arrives over the wire
 * from a client the server does not control, so the compile-time type of the call site
 * is not evidence about the runtime value. Validation is the only thing that is. Typed
 * wrappers around the raw action (see each feature's `*.actions.ts`) restore ergonomics
 * for internal callers without lying about the trust boundary.
 */
export const defineAction =
  <TAuth extends AuthMode, TInput, TOutput>(definition: ActionDefinition<TAuth, TInput, TOutput>) =>
  async (rawInput?: unknown): Promise<ActionResult<TOutput>> => {
    try {
      const viewer = definition.auth === "required" ? await requireViewer() : await getViewer();

      if (definition.rateLimit) {
        const policy = RATE_LIMITS[definition.rateLimit];
        const key = `${definition.name}:${viewer?.id ?? "anonymous"}`;
        const verdict = consume(key, policy);

        if (!verdict.allowed) {
          return failure(
            ERROR_CODE.RATE_LIMITED,
            `Too many requests. Try again in ${verdict.retryAfterSeconds}s.`,
          );
        }
      }

      const parsed = definition.input.safeParse(rawInput);
      if (!parsed.success) {
        return failure(
          ERROR_CODE.VALIDATION,
          firstIssueMessage(parsed.error),
          toFieldErrors(parsed.error),
        );
      }

      const ctx = { viewer } as ActionContext<TAuth>;
      return success(await definition.handler({ input: parsed.data, ctx }));
    } catch (error) {
      return toFailure(definition.name, error);
    }
  };

/**
 * Converts an unknown throw into a client-safe failure.
 *
 * The rule: expected failures (`ActionException`) keep their message; everything else is
 * a bug and is reported as a generic INTERNAL error. This is a security boundary as much
 * as an ergonomic one — Prisma errors embed table names, column names and sometimes
 * parameter values, none of which should reach a browser.
 */
const toFailure = <T>(actionName: string, error: unknown): ActionResult<T> => {
  if (error instanceof ActionException) {
    return failure(error.code, error.message, error.fieldErrors);
  }

  // Unique-constraint violations are almost always a double-submit, which is a
  // meaningful, actionable message rather than an internal error.
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return failure(ERROR_CODE.CONFLICT, "That already exists.");
  }
  // Prisma raises P2025 when an update/delete matches no row — a stale client view.
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
    return failure(ERROR_CODE.NOT_FOUND, "That no longer exists.");
  }

  // Genuine bug. Log with full detail server-side; return nothing useful to a caller.
  console.error(`[action:${actionName}]`, error);

  return failure(
    ERROR_CODE.INTERNAL,
    isProduction
      ? "Something went wrong. Please try again."
      : `Unhandled error in ${actionName} — see the server console.`,
  );
};

/**
 * Flattens Zod issues to `{ field: messages }` so forms can render errors inline
 * instead of showing one toast for a multi-field problem.
 */
const toFieldErrors = (error: z.ZodError): FieldErrors | undefined => {
  const flattened = z.flattenError(error);
  const entries = Object.entries(flattened.fieldErrors).filter(
    (entry): entry is [string, string[]] => Array.isArray(entry[1]) && entry[1].length > 0,
  );

  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
};

/** The message shown in a toast: the first issue, since a toast can only say one thing. */
const firstIssueMessage = (error: z.ZodError): string =>
  error.issues[0]?.message ?? "Please check the highlighted fields.";
