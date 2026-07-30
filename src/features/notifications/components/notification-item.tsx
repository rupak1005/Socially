import Image from "next/image";
import Link from "next/link";
import { HeartIcon, MessageCircleIcon, UserPlusIcon, type LucideIcon } from "lucide-react";

import { UserAvatar } from "@/components/common/user-avatar";
import {
  describeNotification,
  type AppNotification,
  type NotificationKind,
  type NotificationPost,
} from "@/features/notifications/model/notification";
import { formatAbsoluteTimestamp, formatTimestamp } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * One notification row.
 *
 * The icon and colour come from a lookup keyed by the discriminated union's `kind`, typed as
 * `Record<NotificationKind, ...>`. That makes the mapping total: adding a notification type
 * is a compile error until this record is extended. The original used a `switch` with
 * `default: return null`, so a new type would have rendered with no icon and no complaint.
 *
 * Colours are the semantic tokens (`--like`, `--comment`, `--follow`) rather than the
 * original's hardcoded `text-red-500` / `text-blue-500` / `text-green-500`, which did not
 * adapt to dark mode and had drifted from the reds used on the like button itself.
 */

const PRESENTATION: Record<NotificationKind, { icon: LucideIcon; className: string }> = {
  LIKE: { icon: HeartIcon, className: "text-like" },
  COMMENT: { icon: MessageCircleIcon, className: "text-comment" },
  FOLLOW: { icon: UserPlusIcon, className: "text-follow" },
};

interface NotificationItemProps {
  readonly notification: AppNotification;
}

export function NotificationItem({ notification }: NotificationItemProps) {
  const { icon: Icon, className: iconClass } = PRESENTATION[notification.kind];
  const actorName = notification.actor.name ?? notification.actor.username;

  return (
    <div
      className={cn(
        "flex items-start gap-3 px-4 py-3.5 transition-colors",
        // Unread state is carried by a left accent bar *and* a background tint, not by
        // background alone — a 4% background difference is invisible to many users.
        !notification.read && "border-l-2 border-brand bg-brand/[0.04]",
        notification.read && "border-l-2 border-transparent",
      )}
    >
      <div className="relative shrink-0">
        <UserAvatar
          username={notification.actor.username}
          name={notification.actor.name}
          image={notification.actor.image}
          size="md"
        />
        {/* The icon is badged onto the avatar rather than sitting inline with the text, so
            the row's type is identifiable without reading it. */}
        <span
          className={cn(
            "absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full border bg-card",
            iconClass,
          )}
        >
          <Icon className="size-2.5 fill-current" aria-hidden />
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug">
          <Link
            href={`/profile/${notification.actor.username}`}
            className="font-medium hover:underline"
          >
            {actorName}
          </Link>{" "}
          <span className="text-muted-foreground">{describeNotification(notification.kind)}</span>
        </p>

        {/* `notification.post` is only present on the LIKE and COMMENT variants, so this
            narrowing is enforced by the union rather than by a hand-written condition. */}
        {notification.kind !== "FOLLOW" && notification.post ? (
          <PostExcerpt post={notification.post} />
        ) : null}

        {notification.kind === "COMMENT" && notification.comment ? (
          <p className="mt-1.5 border-l-2 border-border/70 pl-2.5 text-sm text-muted-foreground italic">
            {notification.comment}
          </p>
        ) : null}

        <time
          dateTime={notification.createdAt.toISOString()}
          title={formatAbsoluteTimestamp(notification.createdAt)}
          className="mt-1.5 block text-xs text-muted-foreground"
        >
          {formatTimestamp(notification.createdAt)}
        </time>
      </div>
    </div>
  );
}

function PostExcerpt({ post }: { readonly post: NotificationPost }) {
  return (
    <div className="mt-2 flex gap-2.5 rounded-md bg-muted/50 p-2">
      {post.content ? (
        <p className="line-clamp-2 flex-1 text-xs leading-relaxed text-muted-foreground">
          {post.content}
        </p>
      ) : null}

      {post.imageUrl ? (
        <Image
          src={post.imageUrl}
          alt=""
          width={48}
          height={48}
          className="size-12 shrink-0 rounded object-cover"
        />
      ) : null}
    </div>
  );
}
