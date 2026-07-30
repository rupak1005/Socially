"use client";

import { SignInButton } from "@clerk/nextjs";
import { HeartIcon, MessageCircleIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { useViewer } from "@/components/providers/viewer-provider";
import { Button } from "@/components/ui/button";
import type { UseOptimisticLike } from "@/features/posts/hooks/use-optimistic-like";
import { formatCount, pluralize } from "@/lib/format";
import { SPRING, withReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Like and comment controls.
 *
 * The animation here is doing a specific job, not decorating. A like is an *optimistic*
 * action: the UI commits before the server has agreed. The spring pop on the heart is the
 * signal that the input registered, which is what makes the zero-latency update feel
 * intentional rather than like a rendering glitch — and the count crossfades so the number
 * changing is legible at a glance.
 *
 * `useReducedMotion` swaps the spring for a zero-duration transition rather than removing
 * the animation, so the component tree is identical in both branches and the end state is
 * always the same. Scale is the only animated property, and it runs on the compositor.
 */

interface PostActionsProps {
  readonly like: UseOptimisticLike;
  readonly commentCount: number;
  readonly isThreadOpen: boolean;
  readonly onToggleThread: () => void;
  /** Links the disclosure button to the thread it controls, for `aria-controls`. */
  readonly threadId: string;
}

export function PostActions({
  like,
  commentCount,
  isThreadOpen,
  onToggleThread,
  threadId,
}: PostActionsProps) {
  const viewer = useViewer();
  const shouldReduceMotion = useReducedMotion() ?? false;

  const likeLabel = like.liked
    ? `Unlike. ${pluralize(like.count, "like")}`
    : `Like. ${pluralize(like.count, "like")}`;

  return (
    <div className="flex items-center gap-1">
      {viewer ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={like.toggle}
          // `aria-pressed` communicates toggle state. The original conveyed "liked" only
          // through fill colour, which is invisible to a screen reader and to anyone who
          // cannot distinguish the two reds.
          aria-pressed={like.liked}
          aria-label={likeLabel}
          className={cn(
            "gap-2 px-2 text-muted-foreground transition-colors",
            like.liked ? "text-like hover:text-like" : "hover:text-like",
          )}
        >
          <motion.span
            // Key on `liked` so the element remounts and replays the pop on each toggle.
            key={String(like.liked)}
            initial={{ scale: like.liked ? 0.72 : 1 }}
            animate={{ scale: 1 }}
            transition={withReducedMotion(SPRING.tap, shouldReduceMotion)}
            className="flex"
          >
            <HeartIcon className={cn("size-[1.05rem]", like.liked && "fill-current")} aria-hidden />
          </motion.span>

          <AnimatedCount value={like.count} reduceMotion={shouldReduceMotion} />
        </Button>
      ) : (
        <SignInButton mode="modal">
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 px-2 text-muted-foreground hover:text-like"
            aria-label={`Sign in to like. ${pluralize(like.count, "like")}`}
          >
            <HeartIcon className="size-[1.05rem]" aria-hidden />
            <span className="text-xs tabular-nums">{formatCount(like.count)}</span>
          </Button>
        </SignInButton>
      )}

      <Button
        variant="ghost"
        size="sm"
        onClick={onToggleThread}
        aria-expanded={isThreadOpen}
        aria-controls={threadId}
        className={cn(
          "gap-2 px-2 text-muted-foreground transition-colors hover:text-comment",
          isThreadOpen && "text-comment",
        )}
      >
        {/* Open state is carried by colour plus `aria-expanded` above, not by a fill — an
            opacity-modified `currentColor` fill renders inconsistently and adds nothing here. */}
        <MessageCircleIcon className="size-[1.05rem]" aria-hidden />
        <span className="text-xs tabular-nums">{formatCount(commentCount)}</span>
        <span className="sr-only">{isThreadOpen ? "Hide comments" : "Show comments"}</span>
      </Button>
    </div>
  );
}

/**
 * Count that crossfades on change.
 *
 * `mode="popLayout"` removes the outgoing number from layout flow immediately, so the two
 * values do not briefly sit side by side and shove the button wider. `tabular-nums` keeps
 * the glyph width fixed so 9 → 10 does not shift the row.
 */
function AnimatedCount({ value, reduceMotion }: { value: number; reduceMotion: boolean }) {
  return (
    <span className="relative inline-flex min-w-[1.25rem] justify-start text-xs tabular-nums">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={withReducedMotion(SPRING.enter, reduceMotion)}
        >
          {formatCount(value)}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
