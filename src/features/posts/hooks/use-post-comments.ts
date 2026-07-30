"use client";

import { useCallback, useEffect, useState, useTransition } from "react";

import { createComment, fetchComments } from "@/features/posts/api/post.actions";
import type { PostComment } from "@/features/posts/model/post";
import { notifyError } from "@/lib/toast";

type LoadState = "idle" | "loading" | "loaded" | "error";

export interface UsePostComments {
  readonly comments: readonly PostComment[];
  readonly state: LoadState;
  readonly isSubmitting: boolean;
  readonly submit: (content: string) => Promise<boolean>;
  readonly retry: () => void;
}

/**
 * Comments for one post, fetched on disclosure.
 *
 * The feed no longer ships comments with every post (see `server/db/selectors.ts` for why),
 * so they load when the thread is opened. Two behaviours worth noting:
 *
 *   - Fetching is triggered by `enabled` rather than by an imperative call in the click
 *     handler, so the "open the thread" and "load the data" concerns stay separate and the
 *     effect is idempotent under Strict Mode's double-invoke.
 *   - A newly posted comment is appended locally from the action's return value instead of
 *     refetching. The original code posted a comment and then displayed a `post.comments`
 *     array that came from server props, so on any route other than `/` the new comment
 *     simply never appeared — the only `revalidatePath` call was for `/`.
 *
 * `submit` returns a boolean rather than throwing so the caller can decide whether to clear
 * its textarea: clearing on failure discards the user's text.
 */
export const usePostComments = (postId: string, enabled: boolean): UsePostComments => {
  const [comments, setComments] = useState<readonly PostComment[]>([]);
  const [state, setState] = useState<LoadState>("idle");
  const [isSubmitting, startSubmit] = useTransition();

  const load = useCallback(() => {
    setState("loading");

    void fetchComments({ postId }).then((result) => {
      if (!result.ok) {
        setState("error");
        return;
      }

      setComments(result.data);
      setState("loaded");
    });
  }, [postId]);

  useEffect(() => {
    // Only the first disclosure fetches; reopening a loaded thread is instant.
    if (enabled && state === "idle") load();
  }, [enabled, state, load]);

  const submit = useCallback(
    (content: string): Promise<boolean> =>
      new Promise<boolean>((resolve) => {
        startSubmit(() => {
          void createComment({ postId, content }).then((result) => {
            if (!result.ok) {
              notifyError(result.error);
              resolve(false);
              return;
            }

            setComments((current) => [...current, result.data]);
            resolve(true);
          });
        });
      }),
    [postId],
  );

  return { comments, state, isSubmitting, submit, retry: load };
};
