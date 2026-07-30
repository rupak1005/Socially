import { FeedShell } from "@/components/layout/page-shell";
import { PostFeedSkeleton } from "@/features/posts/components/post-skeleton";

/**
 * Root navigation fallback.
 *
 * Shown while a route segment's server work is in flight. The app had no `loading.tsx` at all,
 * so navigating between routes left the *previous* page on screen with no indication that
 * anything was happening — which reads as an unresponsive click.
 *
 * This reuses the feed skeleton because the feed is the most common destination; per-route
 * `<Suspense>` boundaries inside each page provide the more specific fallbacks.
 */
export default function Loading() {
  return (
    <FeedShell>
      <PostFeedSkeleton />
    </FeedShell>
  );
}
