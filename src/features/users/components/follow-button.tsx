"use client";

import { SignInButton } from "@clerk/nextjs";

import { PendingButton } from "@/components/common/pending-button";
import { useViewer } from "@/components/providers/viewer-provider";
import { Button } from "@/components/ui/button";
import { useFollow } from "@/features/users/hooks/use-follow";
import { userDisplayName } from "@/features/users/model/user";
import { cn } from "@/lib/utils";

/**
 * Follow / unfollow control.
 *
 * One component now covers every place a follow can happen — the sidebar suggestions, the
 * explore directory and the profile header — which previously had three separate
 * implementations with three different error behaviours (see `useFollow` for the details).
 *
 * Accessibility and copy details that were missing:
 *   - The accessible name says *who* is being followed. In a list of suggestions, ten
 *     buttons all announced as "Follow" are indistinguishable.
 *   - `aria-pressed` conveys the toggle state, so the state is not carried by colour alone.
 *   - The label reads "Following" at rest and swaps to "Unfollow" on hover/focus. A button
 *     that permanently reads "Unfollow" states the action but hides the current state,
 *     which is the more useful of the two at a glance.
 *   - Signed-out visitors get a sign-in prompt rather than a button that fails on click.
 */

interface FollowButtonProps {
  readonly user: {
    readonly id: string;
    readonly username: string;
    readonly name: string | null;
    readonly viewerIsFollowing: boolean;
    readonly followerCount: number;
  };
  readonly size?: "sm" | "default";
  readonly className?: string;
}

export function FollowButton({ user, size = "sm", className }: FollowButtonProps) {
  const viewer = useViewer();
  const follow = useFollow(user.id, {
    isFollowing: user.viewerIsFollowing,
    followerCount: user.followerCount,
  });

  const displayName = userDisplayName(user);

  if (!viewer) {
    return (
      <SignInButton mode="modal">
        <Button variant="outline" size={size} className={className}>
          Follow
        </Button>
      </SignInButton>
    );
  }

  return (
    <PendingButton
      size={size}
      variant={follow.isFollowing ? "outline" : "default"}
      isPending={follow.isPending}
      pendingLabel={follow.isFollowing ? "Unfollowing" : "Following"}
      onClick={follow.toggle}
      aria-pressed={follow.isFollowing}
      aria-label={follow.isFollowing ? `Unfollow ${displayName}` : `Follow ${displayName}`}
      // `group` scopes the label swap below to this button's own hover/focus state.
      className={cn("group min-w-[5.5rem]", className)}
    >
      {follow.isPending ? null : follow.isFollowing ? (
        <>
          <span className="group-hover:hidden group-focus-visible:hidden">Following</span>
          <span className="hidden group-hover:inline group-focus-visible:inline">Unfollow</span>
        </>
      ) : (
        "Follow"
      )}
    </PendingButton>
  );
}
