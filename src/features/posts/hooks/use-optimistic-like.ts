"use client";

import { useCallback, useState, useTransition } from "react";

import { toggleLike } from "@/features/posts/api/post.actions";
import type { Post } from "@/features/posts/model/post";
import { notifyError } from "@/lib/toast";

interface LikeState {
  readonly liked: boolean;
  readonly count: number;
}

export interface UseOptimisticLike {
  readonly liked: boolean;
  readonly count: number;
  readonly isPending: boolean;
  readonly toggle: () => void;
}

/**
 * Optimistic like with real rollback.
 *
 * The original implementation was optimistic in appearance only. Three defects:
 *
 *   1. It rolled back inside a `catch`, but `toggleLike` *returned* `{ success: false }`
 *      instead of throwing — so the `catch` was unreachable and a failed like left the
 *      heart filled and the count wrong until a full reload.
 *   2. It computed the delta from `hasLiked` in the same tick it called
 *      `setHasLiked(prev => !prev)`, reading the pre-update value. It produced the right
 *      number, but only because the two lines happened to agree; either edited alone
 *      would silently break it.
 *   3. It never reconciled with the server, so a like by another user between render and
 *      click was overwritten by the local guess.
 *
 * This version derives both fields from one state object (so they cannot disagree), snapshots
 * that object before mutating, restores the snapshot on failure, and — on success — adopts
 * the server's authoritative count rather than trusting the local increment.
 *
 * `useTransition` rather than `useOptimistic`: `useOptimistic` reverts automatically when
 * the action settles, which is correct for values the server re-renders. A like count is
 * updated *in place* without re-rendering the route (see `post.actions.ts`), so the value
 * has to survive the action settling — which means owning the state explicitly.
 */
export const useOptimisticLike = (post: Post): UseOptimisticLike => {
  const [state, setState] = useState<LikeState>({
    liked: post.viewerHasLiked,
    count: post.likeCount,
  });
  const [isPending, startTransition] = useTransition();

  const toggle = useCallback(() => {
    // Guard re-entry: a double-click would otherwise fire two toggles that cancel out,
    // leaving the UI showing the opposite of the server's state.
    if (isPending) return;

    const snapshot = state;

    setState({
      liked: !snapshot.liked,
      // `Math.max` guards the display against a stale zero count going negative.
      count: Math.max(0, snapshot.count + (snapshot.liked ? -1 : 1)),
    });

    startTransition(() => {
      void toggleLike({ postId: post.id }).then((result) => {
        if (!result.ok) {
          setState(snapshot);
          notifyError(result.error);
          return;
        }

        setState({ liked: result.data.liked, count: result.data.likeCount });
      });
    });
  }, [isPending, post.id, state]);

  return { liked: state.liked, count: state.count, isPending, toggle };
};
