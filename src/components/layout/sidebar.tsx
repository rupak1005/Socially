import { Suspense } from "react";

import { SuggestedUsers } from "@/features/users/components/suggested-users";
import { ViewerActivity } from "@/features/users/components/viewer-activity";
import { ViewerCard } from "@/features/users/components/viewer-card";
import { Skeleton } from "@/components/ui/skeleton";
import { cardVariants } from "@/components/ui/card";
import { cn } from "@/lib/utils";

import { SignedOutPrompt } from "./signed-out-prompt";

/**
 * Right-hand sidebar.
 *
 * Each panel fetches its own data and sits behind its own `<Suspense>` boundary, so a slow
 * suggestions query delays only the suggestions panel — the feed streams regardless. The
 * original awaited the entire sidebar inline in the root layout, which meant its Clerk call
 * and database read blocked the first byte of every route in the app, including routes that do
 * not render a sidebar.
 *
 * Independent boundaries rather than one wrapping boundary: with a single boundary the slowest
 * panel gates all of them, which is the same serialisation problem one level down.
 */
export function Sidebar({ isAuthenticated }: { readonly isAuthenticated: boolean }) {
  if (!isAuthenticated) {
    return (
      <div className="space-y-4">
        <SignedOutPrompt />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Suspense fallback={<PanelSkeleton lines={3} />}>
        <ViewerCard />
      </Suspense>

      <Suspense fallback={<PanelSkeleton lines={3} />}>
        <SuggestedUsers />
      </Suspense>

      <Suspense fallback={<PanelSkeleton lines={4} />}>
        <ViewerActivity />
      </Suspense>
    </div>
  );
}

function PanelSkeleton({ lines }: { readonly lines: number }) {
  return (
    <div
      aria-hidden
      className={cn(cardVariants({ variant: "panel", padding: "none" }), "space-y-3 p-4")}
    >
      <Skeleton className="h-3.5 w-24" />
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} className="h-8 w-full" />
      ))}
    </div>
  );
}
