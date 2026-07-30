import { cardVariants } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Feed loading placeholder.
 *
 * Geometry deliberately matches `PostCard`: same avatar size, same line heights, same
 * padding. A skeleton whose shape differs from the content it stands in for causes a visible
 * reflow the moment data arrives, which is worse than showing nothing — the page appears to
 * finish loading and then jump.
 *
 * `aria-hidden` because a skeleton has no meaning to announce. The `role="status"` and
 * loading message belong on the container (see `PostFeedSkeleton`), so assistive tech hears
 * "Loading posts" once rather than describing every grey rectangle.
 */
function PostSkeleton({ withMedia = false }: { readonly withMedia?: boolean }) {
  return (
    <div className={cn(cardVariants({ variant: "panel", padding: "none" }), "p-4 sm:p-5")}>
      <div className="flex gap-3">
        <Skeleton className="size-10 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2 py-0.5">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>

      <div className="mt-3 space-y-2">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-[85%]" />
      </div>

      {withMedia ? <Skeleton className="mt-3 aspect-[4/3] w-full rounded-lg" /> : null}

      <div className="mt-4 flex gap-4">
        <Skeleton className="h-7 w-14 rounded-md" />
        <Skeleton className="h-7 w-14 rounded-md" />
      </div>
    </div>
  );
}

/**
 * Three items, with media on the second only.
 *
 * A uniform stack of identical skeletons reads as a loading *pattern*; varying one row reads
 * as content arriving. Three rather than the more common five because three fills the first
 * viewport and every extra skeleton is markup that will be thrown away.
 */
export function PostFeedSkeleton() {
  return (
    <div role="status" aria-label="Loading posts" className="space-y-4">
      <div aria-hidden className="space-y-4">
        <PostSkeleton />
        <PostSkeleton withMedia />
        <PostSkeleton />
      </div>
    </div>
  );
}
