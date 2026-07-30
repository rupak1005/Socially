import Link from "next/link";
import { LinkIcon, MapPinIcon } from "lucide-react";

import { UserAvatar } from "@/components/common/user-avatar";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { getProfile } from "@/features/users/api/user.actions";
import { userDisplayName } from "@/features/users/model/user";
import { formatCount } from "@/lib/format";
import { formatUrlForDisplay } from "@/lib/url";
import { getViewer } from "@/server/auth/viewer";

/**
 * Sidebar card for the signed-in viewer.
 *
 * An async Server Component so the page can stream around it behind `<Suspense>`. The
 * original `Sidebar` was awaited directly in the root layout, which meant a Clerk API call
 * plus a database read blocked the first byte of *every route* in the app — including routes
 * that do not display the sidebar at all.
 *
 * Bugs fixed alongside the restructure:
 *   - The location and website rows rendered `"No location"` / `"No website"` placeholder
 *     text when empty. Telling a user their own profile has no location is not information;
 *     the rows are now simply absent.
 *   - The website was rendered as `<a href={`${user.website}`} target="_blank">` with no
 *     protocol check and no `rel`. A stored `javascript:` URL executed on click, and the
 *     opened tab could reach back through `window.opener`. The value now arrives sanitised
 *     from the domain mapper.
 *   - The handle was printed as `{user.username}` without the `@`, so it was
 *     indistinguishable from the display name above it.
 */
export async function ViewerCard() {
  const viewer = await getViewer();
  if (!viewer) return null;

  const profile = await getProfile(viewer.username);
  if (!profile) return null;

  const displayName = userDisplayName(profile);
  const profileHref = `/profile/${profile.username}`;

  return (
    <Card variant="panel" padding="none">
      <div className="flex flex-col items-center px-5 py-6 text-center">
        <UserAvatar
          username={profile.username}
          name={profile.name}
          image={profile.image}
          size="lg"
          href={profileHref}
        />

        <Link href={profileHref} className="mt-3 text-sm font-semibold hover:underline">
          {displayName}
        </Link>
        <p className="text-xs text-muted-foreground">@{profile.username}</p>

        {profile.bio ? (
          <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
            {profile.bio}
          </p>
        ) : null}

        <Separator className="my-4" />

        <dl className="grid w-full grid-cols-2 gap-2">
          <div>
            <dd className="text-sm font-semibold tabular-nums">
              {formatCount(profile.followerCount)}
            </dd>
            <dt className="text-xs text-muted-foreground">Followers</dt>
          </div>
          <div>
            <dd className="text-sm font-semibold tabular-nums">
              {formatCount(profile.followingCount)}
            </dd>
            <dt className="text-xs text-muted-foreground">Following</dt>
          </div>
        </dl>

        {profile.location || profile.website ? (
          <>
            <Separator className="my-4" />
            <div className="w-full space-y-1.5 text-left text-xs text-muted-foreground">
              {profile.location ? (
                <p className="flex items-center gap-2">
                  <MapPinIcon className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">{profile.location}</span>
                </p>
              ) : null}
              {profile.website ? (
                <a
                  href={profile.website}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="flex items-center gap-2 transition-colors hover:text-foreground"
                >
                  <LinkIcon className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">{formatUrlForDisplay(profile.website)}</span>
                </a>
              ) : null}
            </div>
          </>
        ) : null}
      </div>
    </Card>
  );
}
