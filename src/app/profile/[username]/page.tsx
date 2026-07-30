import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CenteredShell } from "@/components/layout/page-shell";
import { PostFeedSkeleton } from "@/features/posts/components/post-skeleton";
import { ProfileHeader } from "@/features/users/components/profile-header";
import { getProfile } from "@/features/users/api/user.actions";
import { userDisplayName } from "@/features/users/model/user";

import { ProfileTabs } from "./profile-tabs";

/**
 * A user's profile.
 *
 * Two bugs fixed at the route level:
 *
 *   1. `export default async function Page({ params }: any)` then `params.username`. In
 *      Next 15 `params` is a `Promise`, so this relied on a deprecation shim that logs a
 *      warning and is scheduled for removal — and the `any` meant the compiler could not
 *      point it out. It is now typed and awaited.
 *   2. `generateMetadata` was present but entirely commented out, so every profile shared the
 *      site-wide title and description. A profile URL is the single most-shared kind of link
 *      in an app like this, and it was rendering as a bare URL in every preview.
 */

interface ProfilePageProps {
  // Next 15: dynamic route params are async.
  readonly params: Promise<{ readonly username: string }>;
}

export async function generateMetadata({ params }: ProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfile(username);

  if (!profile) return { title: "Profile not found" };

  const displayName = userDisplayName(profile);
  const description = profile.bio ?? `See what @${profile.username} has been posting.`;

  return {
    title: displayName,
    description,
    // `alternates.canonical` keeps a shared link canonical even if it arrives with tracking
    // parameters attached.
    alternates: { canonical: `/profile/${profile.username}` },
    openGraph: {
      title: `${displayName} (@${profile.username})`,
      description,
      url: `/profile/${profile.username}`,
      // The avatar is the only image a profile has; it is a legitimate OG image and is
      // already on an allowlisted host.
      ...(profile.image ? { images: [{ url: profile.image }] } : {}),
    },
  };
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;
  const profile = await getProfile(username);

  // `notFound()` renders the colocated `not-found.tsx` with a 404 status. The original reached
  // this branch for *every* profile in practice, because the un-awaited `params` made
  // `params.username` undefined, the Prisma query threw, and the `catch` returned `null`.
  if (!profile) notFound();

  return (
    <CenteredShell>
      <div className="space-y-6">
        <ProfileHeader profile={profile} />

        <Suspense fallback={<PostFeedSkeleton />}>
          <ProfileTabs userId={profile.id} />
        </Suspense>
      </div>
    </CenteredShell>
  );
}
