import { SignInButton } from "@clerk/nextjs";
import { MessageSquareIcon } from "lucide-react";
import { Suspense } from "react";

import { EmptyState } from "@/components/common/empty-state";
import { FeedShell } from "@/components/layout/page-shell";
import { Sidebar } from "@/components/layout/sidebar";
import { Button } from "@/components/ui/button";
import { FeedLoader } from "@/features/posts/components/feed-loader";
import { PostComposer } from "@/features/posts/components/post-composer";
import { PostFeedSkeleton } from "@/features/posts/components/post-skeleton";
import { getViewer } from "@/server/auth/viewer";

/**
 * Home feed.
 *
 * The original version of this file had a hard runtime crash: it was an `async` Server
 * Component that rendered
 *
 *   <Button onClick={() => document.querySelector('textarea')?.focus()}>
 *
 * inside its empty state. React throws "Event handlers cannot be passed to Client Component
 * props" for that, so the signed-in-with-no-posts case — the state every brand-new user lands
 * in — failed to render at all. It also imported seven symbols it never used
 * (`ModeToggle`, `Image`, `Link`, `UserButton`, `UserProfile`, `SignedIn`, `SignedOut`) and
 * awaited four independent queries sequentially.
 *
 * Now: one `getViewer()` call (memoised per request, so the sidebar's panels reuse it), and the
 * feed streams behind `<Suspense>` so the composer and sidebar paint without waiting on the
 * posts query.
 */
export default async function HomePage() {
  const viewer = await getViewer();

  return (
    <FeedShell sidebar={<Sidebar isAuthenticated={viewer !== null} />}>
      <div className="space-y-4">
        {viewer ? <PostComposer /> : <WelcomePanel />}

        <Suspense fallback={<PostFeedSkeleton />}>
          <FeedLoader
            emptyState={
              <EmptyState
                icon={MessageSquareIcon}
                title="Nothing here yet"
                description={
                  viewer
                    ? "Be the first to post something."
                    : "Sign in to start following people and see their posts."
                }
                action={
                  viewer ? null : (
                    <SignInButton mode="modal">
                      <Button size="sm">Sign in</Button>
                    </SignInButton>
                  )
                }
              />
            }
          />
        </Suspense>
      </div>
    </FeedShell>
  );
}

/**
 * Signed-out introduction.
 *
 * Replaces a panel built from `bg-gradient-to-r from-blue-50 to-purple-50` with
 * `bg-clip-text text-transparent` gradient heading text and a gradient "Get Started" button —
 * plus a "Learn More" button that was wired to nothing at all, so the one thing a visitor
 * might click did nothing.
 *
 * Gradient text is also an accessibility problem: `text-transparent` with a background clip
 * means the heading has no computed colour, so it fails contrast checks and disappears
 * entirely in forced-colors/high-contrast mode. Type hierarchy and spacing carry the emphasis
 * here instead, which is what the products this is aiming at actually do.
 */
function WelcomePanel() {
  return (
    <section className="rounded-xl border surface-panel px-6 py-8 text-center sm:px-8 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-display sm:text-3xl">
        Short updates, no noise.
      </h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
        Post what you&apos;re thinking, follow the people you care about, and skip everything else.
      </p>
      <div className="mt-6">
        <SignInButton mode="modal">
          <Button size="lg">Get started</Button>
        </SignInButton>
      </div>
    </section>
  );
}
