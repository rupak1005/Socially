import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Notification inbox placeholder.
 *
 * Rendered by the route's `<Suspense>` fallback while the first page streams, so it appears
 * for a fraction of a second on a fast connection — which is exactly why its geometry has to
 * match `NotificationItem` (same avatar size, same three text lines, same padding). A
 * mismatched skeleton produces a visible jump precisely at the moment the user's attention
 * has arrived.
 *
 * The original version rendered a fixed `h-[calc(100vh-12rem)]` scroll area containing five
 * rows, each with a full-width 80px block for the post excerpt — but most notifications are
 * follows, which have no excerpt at all. So the skeleton was consistently taller than the
 * content that replaced it.
 */
export function NotificationSkeleton() {
  return (
    <Card variant="panel" padding="none" role="status" aria-label="Loading notifications">
      <CardHeader className="flex-row items-center justify-between border-b py-4">
        <Skeleton className="h-4 w-24" />
      </CardHeader>

      <CardContent className="divide-y divide-border/60 p-0" aria-hidden>
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="flex items-start gap-3 border-l-2 border-transparent px-4 py-3.5"
          >
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2 py-0.5">
              <Skeleton className="h-3.5 w-48" />
              {/* Only some rows carry an excerpt, mirroring the real distribution. */}
              {index % 2 === 0 ? <Skeleton className="h-8 w-full max-w-sm rounded-md" /> : null}
              <Skeleton className="h-3 w-12" />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
