"use client";

import { useCallback, useState, useTransition } from "react";

import { toggleFollow } from "@/features/users/api/user.actions";
import { notifyError } from "@/lib/toast";

export interface UseFollow {
  readonly isFollowing: boolean;
  readonly followerCount: number;
  readonly isPending: boolean;
  readonly toggle: () => void;
}

/**
 * Follow/unfollow with optimistic state and rollback.
 *
 * Same shape as `useOptimisticLike`, and deliberately so — a follow and a like are the same
 * interaction pattern (an idempotent toggle whose server response is authoritative), and
 * having them behave identically is what makes the app feel coherent. The alternative was
 * what existed: three separate implementations of "follow" across `FollowButton`,
 * `ExploreUserItem` and `ProfilePageClient`, each handling errors differently.
 *
 *   - `FollowButton` awaited the action, ignored its result, and toasted success
 *     unconditionally — a failed follow reported success.
 *   - `ExploreUserItem` checked `result?.success` and, on the `undefined` returned by the
 *     unauthenticated path, silently did nothing.
 *   - `ProfilePageClient` inverted a local boolean with no server reconciliation at all.
 */
export const useFollow = (
  userId: string,
  initial: { isFollowing: boolean; followerCount: number },
): UseFollow => {
  const [state, setState] = useState(initial);
  const [isPending, startTransition] = useTransition();

  const toggle = useCallback(() => {
    if (isPending) return;

    const snapshot = state;

    setState({
      isFollowing: !snapshot.isFollowing,
      followerCount: Math.max(0, snapshot.followerCount + (snapshot.isFollowing ? -1 : 1)),
    });

    startTransition(() => {
      void toggleFollow({ userId }).then((result) => {
        if (!result.ok) {
          setState(snapshot);
          notifyError(result.error);
          return;
        }

        // Adopt the server's count so concurrent follows by other users are reflected.
        setState({
          isFollowing: result.data.following,
          followerCount: result.data.followerCount,
        });
      });
    });
  }, [isPending, state, userId]);

  return { ...state, isPending, toggle };
};
