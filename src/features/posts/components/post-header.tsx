import Link from "next/link";
import type { ReactNode } from "react";

import { UserAvatar } from "@/components/common/user-avatar";
import { authorDisplayName, type PostAuthor } from "@/features/posts/model/post";
import { formatAbsoluteTimestamp, formatTimestamp } from "@/lib/format";

/**
 * Post byline.
 *
 * Two things the original got wrong that are fixed here:
 *
 *   - The timestamp was a bare `<span>` containing `formatDistanceToNow(...) + " ago"`.
 *     Relative time is meaningless without an absolute reference, so it is now a `<time>`
 *     element carrying a machine-readable `dateTime` and a `title` with the full date —
 *     which gives sighted users a hover tooltip and assistive tech an unambiguous value.
 *   - The author's name and handle were three separate `<Link>`s to the same href stacked
 *     next to each other, producing three consecutive identical tab stops per post. The
 *     avatar link (labelled) and the name link are now the only two.
 */

interface PostHeaderProps {
  readonly author: PostAuthor;
  readonly createdAt: Date;
  /** Rendered right-aligned; the owner-only delete control. */
  readonly action?: ReactNode;
}

export function PostHeader({ author, createdAt, action }: PostHeaderProps) {
  const displayName = authorDisplayName(author);
  const profileHref = `/profile/${author.username}`;

  return (
    <header className="flex gap-3">
      <UserAvatar
        username={author.username}
        name={author.name}
        image={author.image}
        size="md"
        href={profileHref}
      />

      <div className="flex min-w-0 flex-1 items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            href={profileHref}
            className="block truncate text-sm font-semibold hover:text-foreground/80"
          >
            {displayName}
          </Link>

          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="truncate">@{author.username}</span>
            <span aria-hidden>·</span>
            <time
              dateTime={createdAt.toISOString()}
              title={formatAbsoluteTimestamp(createdAt)}
              className="shrink-0 tabular-nums"
            >
              {formatTimestamp(createdAt)}
            </time>
          </div>
        </div>

        {action ? <div className="-mt-1 -mr-2 shrink-0">{action}</div> : null}
      </div>
    </header>
  );
}
