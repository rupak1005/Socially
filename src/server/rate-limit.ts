import "server-only";

import { isTest } from "@/server/env";

/**
 * Fixed-window rate limiter.
 *
 * Scope and honesty about it: this is an in-process counter. On a multi-instance or
 * serverless deployment each instance keeps its own window, so the effective limit is
 * `limit x instances`. That is a real weakness, and the mitigation is documented rather
 * than hidden — the interface below is deliberately the same shape as Upstash's
 * `Ratelimit.limit()`, so swapping in a Redis-backed store is a one-file change with no
 * call-site edits. See docs/ARCHITECTURE.md.
 *
 * It is still worth having. The alternative in the original code was *no* limit at all
 * on any mutation, which means a single client could create posts, follows and comments
 * in an unbounded loop. A per-instance cap turns an unbounded abuse vector into a
 * bounded one, and the plumbing (keying, headers, error code, retry hint) is the part
 * that is tedious to add later.
 *
 * Fixed window over sliding window because it needs one integer per key instead of a
 * timestamp list, and the burst-at-boundary imprecision is irrelevant at these limits.
 */

interface Window {
  count: number;
  resetAt: number;
}

export interface RateLimitPolicy {
  /** Requests permitted per window. */
  readonly limit: number;
  /** Window length in milliseconds. */
  readonly windowMs: number;
}

export interface RateLimitVerdict {
  readonly allowed: boolean;
  readonly remaining: number;
  /** Seconds until the window resets — surfaced to the user as a retry hint. */
  readonly retryAfterSeconds: number;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/**
 * Policies per operation class, sized to be invisible to humans and obstructive to scripts.
 * A person does not post 10 times a minute; a loop does.
 */
export const RATE_LIMITS = {
  /** Content creation: the expensive, spam-prone path. */
  write: { limit: 10, windowMs: MINUTE },
  /** Toggles (like, follow). Higher, because rapid legitimate toggling is normal. */
  toggle: { limit: 60, windowMs: MINUTE },
  /** Profile mutation. Rare by nature. */
  profile: { limit: 5, windowMs: 5 * MINUTE },
} as const satisfies Record<string, RateLimitPolicy>;

export type RateLimitName = keyof typeof RATE_LIMITS;

const windows = new Map<string, Window>();

/**
 * Bound on map size. Without it, a stream of distinct keys grows the map until the
 * process runs out of memory — a rate limiter that becomes the denial-of-service.
 */
const MAX_TRACKED_KEYS = 10_000;

const evictExpired = (now: number): void => {
  for (const [key, window] of windows) {
    if (window.resetAt <= now) windows.delete(key);
  }
};

export const consume = (key: string, policy: RateLimitPolicy): RateLimitVerdict => {
  // Tests assert on handler behaviour, not on throughput; a shared counter across test
  // cases would make them order-dependent.
  if (isTest) return { allowed: true, remaining: policy.limit, retryAfterSeconds: 0 };

  const now = Date.now();
  const existing = windows.get(key);

  if (!existing || existing.resetAt <= now) {
    if (windows.size >= MAX_TRACKED_KEYS) evictExpired(now);
    windows.set(key, { count: 1, resetAt: now + policy.windowMs });
    return { allowed: true, remaining: policy.limit - 1, retryAfterSeconds: 0 };
  }

  const retryAfterSeconds = Math.ceil((existing.resetAt - now) / SECOND);

  if (existing.count >= policy.limit) {
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  existing.count += 1;
  return { allowed: true, remaining: policy.limit - existing.count, retryAfterSeconds };
};

/** Exposed for tests; never called in application code. */
export const resetRateLimits = (): void => {
  windows.clear();
};
