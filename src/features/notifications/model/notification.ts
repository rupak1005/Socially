/**
 * Notifications domain model.
 *
 * `type` is modelled as a discriminated union rather than the raw Prisma enum plus optional
 * fields. The original shape was "a `type` string alongside nullable `post` and `comment`",
 * which forced every consumer to re-derive which combinations were legal:
 *
 *   notification.post && (notification.type === "LIKE" || notification.type === "COMMENT")
 *     && notification.type === "COMMENT" && notification.comment && ...
 *
 * That expression appeared inline in the page's JSX, and it is the shape of code that gets a
 * case wrong eventually. With a union, `notification.comment` only *exists* on the COMMENT
 * variant, so the compiler rules out the illegal combinations instead of the reader.
 */

export interface NotificationActor {
  readonly id: string;
  readonly username: string;
  readonly name: string | null;
  readonly image: string | null;
}

interface NotificationBase {
  readonly id: string;
  readonly actor: NotificationActor;
  readonly read: boolean;
  readonly createdAt: Date;
}

/** Post excerpt shown alongside a like or comment. */
export interface NotificationPost {
  readonly id: string;
  readonly content: string | null;
  readonly imageUrl: string | null;
}

export type AppNotification =
  | (NotificationBase & { readonly kind: "FOLLOW" })
  | (NotificationBase & { readonly kind: "LIKE"; readonly post: NotificationPost | null })
  | (NotificationBase & {
      readonly kind: "COMMENT";
      readonly post: NotificationPost | null;
      readonly comment: string | null;
    });

export type NotificationKind = AppNotification["kind"];

// ── Mapper ───────────────────────────────────────────────────────────────────

interface NotificationRow {
  readonly id: string;
  readonly type: "LIKE" | "COMMENT" | "FOLLOW";
  readonly read: boolean;
  readonly createdAt: Date;
  readonly creator: NotificationActor;
  readonly post: {
    readonly id: string;
    readonly content: string | null;
    readonly image: string | null;
  } | null;
  readonly comment: { readonly id: string; readonly content: string } | null;
}

const toPost = (row: NotificationRow["post"]): NotificationPost | null =>
  row ? { id: row.id, content: row.content, imageUrl: row.image } : null;

export const toAppNotification = (row: NotificationRow): AppNotification => {
  const base: NotificationBase = {
    id: row.id,
    actor: row.creator,
    read: row.read,
    createdAt: row.createdAt,
  };

  switch (row.type) {
    case "FOLLOW":
      return { ...base, kind: "FOLLOW" };
    case "LIKE":
      return { ...base, kind: "LIKE", post: toPost(row.post) };
    case "COMMENT":
      return {
        ...base,
        kind: "COMMENT",
        post: toPost(row.post),
        comment: row.comment?.content ?? null,
      };
  }
};

/**
 * Sentence describing what happened.
 *
 * Centralised so the copy is consistent and — because the switch is exhaustive over the
 * union with no `default` — adding a fourth notification type becomes a compile error here
 * rather than a silently blank row. The original had a `default: return null` in its icon
 * lookup and a nested ternary for its text, so a new type would have rendered as an
 * unlabelled, iconless entry.
 */
export const describeNotification = (kind: NotificationKind): string => {
  switch (kind) {
    case "FOLLOW":
      return "started following you";
    case "LIKE":
      return "liked your post";
    case "COMMENT":
      return "commented on your post";
  }
};
