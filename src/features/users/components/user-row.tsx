import Link from "next/link";

import { UserAvatar } from "@/components/common/user-avatar";
import { FollowButton } from "@/features/users/components/follow-button";
import { userDisplayName, type UserSummary } from "@/features/users/model/user";
import { pluralize } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * A user in a list — the directory, the suggestion sidebar.
 *
 * Deliberately *not* marked `"use client"`. Nothing here needs interactivity except the
 * follow button, which is a client component in its own right — so when the sidebar (a
 * Server Component) renders this row, only the button's JavaScript is sent. The original
 * `ExploreUserItem` carried `"use client"` itself, which pulled the entire row, its links
 * and its text into the client bundle in order to make one button work.
 *
 * The directory list is a client component and therefore bundles this row, which is the
 * correct tradeoff there: search results change on the client, so the rows must too.
 *
 * `density` exists because the sidebar column is roughly half the width of the explore
 * column, and the same row at the same density is either cramped in one or empty in the
 * other. Two named densities beat conditional class strings at each call site.
 */

interface UserRowProps {
  readonly user: UserSummary;
  readonly density?: "comfortable" | "compact";
  readonly className?: string;
}

export function UserRow({ user, density = "comfortable", className }: UserRowProps) {
  const displayName = userDisplayName(user);
  const profileHref = `/profile/${user.username}`;
  const isCompact = density === "compact";

  return (
    <div
      className={cn(
        "flex items-center gap-3 transition-colors hover:bg-muted/40",
        isCompact ? "rounded-lg px-2 py-2" : "px-4 py-3",
        className,
      )}
    >
      <UserAvatar
        username={user.username}
        name={user.name}
        image={user.image}
        size={isCompact ? "sm" : "md"}
        href={profileHref}
      />

      <div className="min-w-0 flex-1">
        <Link href={profileHref} className="block truncate text-sm font-medium hover:underline">
          {displayName}
        </Link>
        <p className="truncate text-xs text-muted-foreground">@{user.username}</p>

        {/* The follower count is the single most useful signal for "should I follow this
            person?", so it appears at comfortable density. In the narrow sidebar the bio
            would wrap to four lines, so neither is shown there. */}
        {!isCompact && user.bio ? (
          <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{user.bio}</p>
        ) : null}
        {isCompact ? (
          <p className="text-xs text-muted-foreground">
            {pluralize(user.followerCount, "follower")}
          </p>
        ) : null}
      </div>

      {/* No follow button on your own row — the directory query already excludes the
          viewer, but a profile-scoped list could include them. */}
      {user.isViewer ? null : <FollowButton user={user} size="sm" className="shrink-0" />}
    </div>
  );
}
