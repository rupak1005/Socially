import { notFound } from "next/navigation";
import { BellIcon, MessageSquareIcon, UsersIcon } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { PendingButton } from "@/components/common/pending-button";
import { SignedOutPrompt } from "@/components/layout/signed-out-prompt";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NotificationItem } from "@/features/notifications/components/notification-item";
import { NotificationSkeleton } from "@/features/notifications/components/notification-skeleton";
import { PostCard } from "@/features/posts/components/post-card";
import { PostComposer } from "@/features/posts/components/post-composer";
import { PostFeedSkeleton } from "@/features/posts/components/post-skeleton";
import { ProfileHeader } from "@/features/users/components/profile-header";
import { UserRow } from "@/features/users/components/user-row";
import { isProduction } from "@/server/env";

import { PreviewViewer } from "./preview-viewer";
import {
  NOTIFICATIONS,
  OTHER_PROFILE,
  OWN_PROFILE,
  POSTS,
  SUGGESTIONS,
  VIEWER,
} from "./fixtures";

/**
 * Component gallery — development only.
 *
 * A scratch harness for looking at the UI without a database, a Clerk account or an UploadThing
 * app. Every component below is the real one; only the data is fixtures (see `fixtures.ts`, which
 * is typed against the real domain models so it cannot drift).
 *
 * It exists because the app's routes are all database-backed, so there is otherwise no way to
 * review the interface locally without provisioning three external services. The equivalent in a
 * larger project is Storybook; this is one file and no dependencies.
 *
 * `notFound()` in production, so it cannot ship. Delete the `src/app/preview/` directory when it
 * has served its purpose — nothing else imports it.
 *
 * What does not work here, by design: anything that calls a server action. Clicking like, follow,
 * or expanding a comment thread will reach the database, fail, and surface the error state — which
 * is itself worth seeing.
 */
export default function PreviewPage() {
  if (isProduction) notFound();

  return (
    // A plain container rather than one of the page shells: the gallery is deliberately wider than
    // any real route so components can sit side by side.
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <div className="space-y-12 pb-16">
        <header className="space-y-2">
          <p className="text-muted-foreground font-mono text-xs">development only</p>
          <h1 className="text-2xl font-semibold tracking-display">Component gallery</h1>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Real components, fixture data, no database. Toggle the theme in the header — every
            colour below is a token, so both themes are the same markup.
          </p>
        </header>

        {/* Signed-in surfaces need a viewer in context; PreviewViewer supplies a fixture one. */}
        <PreviewViewer viewer={VIEWER}>
          <Section
            title="Composer"
            note="Character counter appears in the last 20% of the budget. ⌘↵ submits."
          >
            <PostComposer />
          </Section>

          <Section
            title="Feed"
            note="Second post is the viewer's own — note the delete control. Third has no display name, so it falls back to the username. Fourth is 31 days old, so the timestamp switches from relative to absolute."
          >
            <ul className="space-y-4">
              {POSTS.map((post) => (
                <li key={post.id}>
                  <PostCard post={post} />
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Profile — someone else" note="Follow action.">
            <ProfileHeader profile={OTHER_PROFILE} />
          </Section>

          <Section title="Profile — your own" note="Edit action. Open it to see inline validation.">
            <ProfileHeader profile={OWN_PROFILE} />
          </Section>

          <Section title="People" note="Two densities: comfortable (directory) and compact (sidebar).">
            <div className="grid gap-4 sm:grid-cols-[1fr_16rem]">
              <Card variant="panel" padding="none">
                <ul className="divide-border/60 divide-y">
                  {SUGGESTIONS.map((user) => (
                    <li key={user.id}>
                      <UserRow user={user} />
                    </li>
                  ))}
                </ul>
              </Card>
              <Card variant="panel" padding="compact">
                <div className="space-y-0.5 px-2">
                  {SUGGESTIONS.map((user) => (
                    <UserRow key={user.id} user={user} density="compact" />
                  ))}
                </div>
              </Card>
            </div>
          </Section>

          <Section
            title="Notifications"
            note="Unread rows carry a left accent bar as well as a background tint — state is never colour alone."
          >
            <Card variant="panel" padding="none">
              <ul className="divide-border/60 divide-y">
                {NOTIFICATIONS.map((notification) => (
                  <li key={notification.id}>
                    <NotificationItem notification={notification} />
                  </li>
                ))}
              </ul>
            </Card>
          </Section>
        </PreviewViewer>

        <Section title="Signed out" note="The sidebar prompt shown to visitors.">
          <div className="max-w-xs">
            <SignedOutPrompt />
          </div>
        </Section>

        <Section title="Empty states" note="One component, consistent treatment.">
          <div className="space-y-4">
            <Card variant="panel" padding="none">
              <EmptyState
                icon={MessageSquareIcon}
                title="Nothing here yet"
                description="Be the first to post something."
                action={<Button size="sm">Write a post</Button>}
              />
            </Card>
            <Card variant="panel" padding="none">
              <EmptyState
                icon={UsersIcon}
                title="No matches"
                description="Try a different name or username."
              />
            </Card>
            <Card variant="panel" padding="none">
              <EmptyState icon={BellIcon} title="No notifications" />
            </Card>
          </div>
        </Section>

        <Section
          title="Loading states"
          note="Geometry matches the real content, so nothing jumps when data arrives."
        >
          <div className="space-y-4">
            <PostFeedSkeleton />
            <NotificationSkeleton />
          </div>
        </Section>

        <Section title="Buttons" note="Variants, sizes, and the pending state.">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Primary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="link">Link</Button>
            <Button size="sm">Small</Button>
            <Button size="lg">Large</Button>
            <PendingButton isPending>Saving</PendingButton>
            <Button disabled>Disabled</Button>
          </div>
        </Section>

        <Section
          title="Semantic colour"
          note="Named for what they communicate. The only saturated colour in the interface."
        >
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["brand", "bg-brand"],
                ["like", "bg-like"],
                ["comment", "bg-comment"],
                ["follow", "bg-follow"],
                ["destructive", "bg-destructive"],
              ] as const
            ).map(([name, className]) => (
              <div key={name} className="flex items-center gap-2 rounded-lg border px-3 py-2">
                <span className={`size-4 rounded-full ${className}`} aria-hidden />
                <span className="font-mono text-xs">{name}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Elevation" note="Two-part shadows. In dark mode, elevation is lightness.">
          <div className="flex flex-wrap gap-4">
            {(["shadow-e1", "shadow-e2", "shadow-e3"] as const).map((shadow) => (
              <div
                key={shadow}
                className={`bg-card grid size-24 place-items-center rounded-xl border font-mono text-xs ${shadow}`}
              >
                {shadow.replace("shadow-", "")}
              </div>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
}

function Section({
  title,
  note,
  children,
}: {
  readonly title: string;
  readonly note?: string;
  readonly children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold tracking-title">{title}</h2>
        {note ? (
          <p className="text-muted-foreground max-w-xl text-xs leading-relaxed">{note}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}


