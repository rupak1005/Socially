"use client";

import { motion, useReducedMotion } from "motion/react";
import { useCallback, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { PostCard } from "@/features/posts/components/post-card";
import type { Post } from "@/features/posts/model/post";
import { listItemVariants, SPRING, staggerDelay, withReducedMotion } from "@/lib/motion";
import { notifyError } from "@/lib/toast";
import type { ActionResult } from "@/server/action/result";
import type { Page } from "@/server/db/pagination";

/**
 * Paginated list of posts.
 *
 * The first page is rendered on the server and handed in as `initialPage`, so the feed is
 * present in the initial HTML (good for LCP and for anyone without JS). Subsequent pages are
 * fetched through an injected `loadMore` function.
 *
 * `loadMore` is a prop rather than a hardcoded import — dependency inversion, and the reason
 * this one component serves all three surfaces that list posts (home feed, profile posts tab,
 * profile likes tab). Previously each rendered its own `posts.map(...)` with its own empty
 * state and no pagination at all, and the three had already drifted apart.
 *
 * Only newly appended posts animate in. Animating the server-rendered first page would mean
 * the feed fades in on every navigation, which reads as slow rather than smooth.
 */

interface PostListProps {
  readonly initialPage: Page<Post>;
  /** Injected pager. Returns the next page for a cursor. */
  readonly loadMore: (cursor: string) => Promise<ActionResult<Page<Post>>>;
  readonly emptyState: React.ReactNode;
  /** Labels the list for assistive tech, e.g. "Post feed" vs "Liked posts". */
  readonly label: string;
}

export function PostList({ initialPage, loadMore, emptyState, label }: PostListProps) {
  const [posts, setPosts] = useState<readonly Post[]>(initialPage.items);
  const [cursor, setCursor] = useState<string | null>(initialPage.nextCursor);
  const [isLoading, startLoading] = useTransition();
  const shouldReduceMotion = useReducedMotion() ?? false;

  // Index of the first post appended after the initial render; everything before it was
  // server-rendered and must not animate.
  const [animateFrom, setAnimateFrom] = useState(initialPage.items.length);

  const handleLoadMore = useCallback(() => {
    if (!cursor || isLoading) return;

    startLoading(() => {
      void loadMore(cursor).then((result) => {
        if (!result.ok) {
          notifyError(result.error);
          return;
        }

        setAnimateFrom(posts.length);
        // De-duplicate by id. A post created by another user between page fetches shifts
        // the window, and while the cursor makes that rare it is not impossible — a
        // duplicate key would be a React warning and a visibly repeated post.
        setPosts((current) => {
          const seen = new Set(current.map((post) => post.id));
          return [...current, ...result.data.items.filter((post) => !seen.has(post.id))];
        });
        setCursor(result.data.nextCursor);
      });
    });
  }, [cursor, isLoading, loadMore, posts.length]);

  if (posts.length === 0) return <>{emptyState}</>;

  return (
    <div className="space-y-4">
      <ul aria-label={label} className="space-y-4">
        {posts.map((post, index) => {
          const shouldAnimate = index >= animateFrom;

          return (
            <motion.li
              key={post.id}
              initial={shouldAnimate ? "hidden" : false}
              animate="visible"
              variants={listItemVariants}
              transition={withReducedMotion(
                { ...SPRING.enter, delay: staggerDelay(index - animateFrom) },
                shouldReduceMotion,
              )}
            >
              <PostCard post={post} />
            </motion.li>
          );
        })}
      </ul>

      {cursor ? (
        <div className="flex justify-center pt-2 pb-6">
          <Button
            variant="outline"
            onClick={handleLoadMore}
            disabled={isLoading}
            aria-busy={isLoading}
            className="min-w-40"
          >
            {isLoading ? "Loading…" : "Load more"}
          </Button>
        </div>
      ) : (
        // An explicit end-of-list marker. Without it, a feed that simply stops is
        // indistinguishable from one that failed to load more.
        <p className="pb-6 text-center text-xs text-muted-foreground">You&apos;re all caught up.</p>
      )}
    </div>
  );
}
