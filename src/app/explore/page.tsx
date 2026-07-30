import type { Metadata } from "next";
import { Suspense } from "react";

import { FeedShell } from "@/components/layout/page-shell";
import { Sidebar } from "@/components/layout/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { getDirectoryPage } from "@/features/users/api/user.actions";
import { UserDirectory } from "@/features/users/components/user-directory";
import { getViewer } from "@/server/auth/viewer";

export const metadata: Metadata = {
  title: "Explore",
  description: "Find people to follow.",
};

/**
 * User directory.
 *
 * The original awaited `currentUser()` and assigned it to a variable it never used — a
 * round trip to Clerk's API on every page load for nothing — then awaited `getAllUsers()`,
 * which returned *every* user in the database with their bio, location, website and join
 * date, plus a redundant copy of the current user's id stamped onto every row.
 *
 * The first page is now server-rendered and bounded; search and further pages go through
 * `fetchDirectory`.
 */
export default async function ExplorePage() {
  const viewer = await getViewer();

  return (
    <FeedShell sidebar={<Sidebar isAuthenticated={viewer !== null} />}>
      <div className="space-y-4">
        <div>
          <h1 className="text-lg font-semibold tracking-title">Explore</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Find people to follow, sorted by how many followers they have.
          </p>
        </div>

        <Suspense fallback={<DirectorySkeleton />}>
          <DirectoryLoader />
        </Suspense>
      </div>
    </FeedShell>
  );
}

/** Separate component so the query's `await` happens inside the Suspense boundary. */
async function DirectoryLoader() {
  const initialPage = await getDirectoryPage();
  return <UserDirectory initialPage={initialPage} />;
}

function DirectorySkeleton() {
  return (
    <div role="status" aria-label="Loading people" className="space-y-4">
      <Skeleton className="h-10 w-full" />
      <div aria-hidden className="divide-y divide-border/60 rounded-xl border surface-panel">
        {[0, 1, 2, 3, 4].map((index) => (
          <div key={index} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-8 w-[5.5rem] rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}
