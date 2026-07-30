"use client";

import { CalendarIcon, LinkIcon, MapPinIcon } from "lucide-react";

import { UserAvatar } from "@/components/common/user-avatar";
import { Card } from "@/components/ui/card";
import { EditProfileDialog } from "@/features/users/components/edit-profile-dialog";
import { FollowButton } from "@/features/users/components/follow-button";
import { userDisplayName, type UserProfile } from "@/features/users/model/user";
import { formatCount, formatMonthYear } from "@/lib/format";
import { formatUrlForDisplay } from "@/lib/url";

/**
 * Profile header.
 *
 * The ownership check is the notable change. The original decided whether to show "Edit
 * profile" with:
 *
 *   currentUser?.username === user.username ||
 *   currentUser?.emailAddresses[0].emailAddress.split("@")[0] === user.username
 *
 * That is a guess, and it guesses wrong in both directions. Clerk's `username` is often
 * `null`, so the first branch fails for most accounts; the second then compares an email
 * local part against a username, which matches unrelated people (anyone whose username
 * happens to equal another user's email prefix) and misses the owner whenever their
 * username was allocated with a numeric suffix on collision. It also reads
 * `emailAddresses[0]` without a bounds check.
 *
 * `profile.isViewer` is resolved on the server by comparing primary keys. There is nothing
 * left to guess.
 */

interface ProfileHeaderProps {
  readonly profile: UserProfile;
}

export function ProfileHeader({ profile }: ProfileHeaderProps) {
  const displayName = userDisplayName(profile);

  return (
    <Card variant="panel" padding="none">
      <div className="flex flex-col items-center px-6 py-8 text-center">
        <UserAvatar
          username={profile.username}
          name={profile.name}
          image={profile.image}
          size="xl"
          href={false}
        />

        <h1 className="mt-4 text-xl font-semibold">{displayName}</h1>
        <p className="text-sm text-muted-foreground">@{profile.username}</p>

        {profile.bio ? (
          <p className="mt-3 max-w-sm text-sm leading-relaxed">{profile.bio}</p>
        ) : null}

        {/* A definition list, because these are label/value pairs. `dl` gives assistive
            tech the association that three sibling divs did not. */}
        <dl className="mt-6 grid w-full max-w-xs grid-cols-3 gap-2">
          <Stat label="Posts" value={profile.postCount} />
          <Stat label="Followers" value={profile.followerCount} />
          <Stat label="Following" value={profile.followingCount} />
        </dl>

        <div className="mt-6 w-full max-w-xs">
          {profile.isViewer ? (
            <EditProfileDialog profile={profile} />
          ) : (
            <FollowButton user={profile} size="default" className="w-full" />
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          {profile.location ? (
            <span className="flex items-center gap-1.5">
              <MapPinIcon className="size-3.5" aria-hidden />
              {profile.location}
            </span>
          ) : null}

          {/* `profile.website` is already sanitised to http(s) by the domain mapper, so this
              cannot render a `javascript:` href. `rel="noopener noreferrer"` was missing on
              the original, which let the opened page reach back via `window.opener`. */}
          {profile.website ? (
            <a
              href={profile.website}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="flex items-center gap-1.5 transition-colors hover:text-foreground"
            >
              <LinkIcon className="size-3.5" aria-hidden />
              {formatUrlForDisplay(profile.website)}
            </a>
          ) : null}

          <span className="flex items-center gap-1.5">
            <CalendarIcon className="size-3.5" aria-hidden />
            <span>
              Joined{" "}
              <time dateTime={profile.joinedAt.toISOString()}>
                {formatMonthYear(profile.joinedAt)}
              </time>
            </span>
          </span>
        </div>
      </div>
    </Card>
  );
}

function Stat({ label, value }: { readonly label: string; readonly value: number }) {
  return (
    <div>
      <dd className="text-base font-semibold tabular-nums">{formatCount(value)}</dd>
      <dt className="text-xs text-muted-foreground">{label}</dt>
    </div>
  );
}
