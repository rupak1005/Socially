import "server-only";

import {
  toAppNotification,
  type AppNotification,
} from "@/features/notifications/model/notification";
import { db } from "@/server/db/client";
import {
  buildPage,
  cursorArgs,
  mapPage,
  type Page,
  type PaginationInput,
} from "@/server/db/pagination";
import { notificationSelect } from "@/server/db/selectors";

/**
 * Notification data access.
 *
 * Every function here takes the recipient's id and uses it as a query predicate. That is the
 * fix for the app's second-worst security bug: `markNotificationsAsRead(notificationIds)`
 * performed
 *
 *   prisma.notification.updateMany({ where: { id: { in: notificationIds } }, ... })
 *
 * with no `auth()` call anywhere in the function and no ownership condition — so any caller,
 * signed in or not, could mark any user's notifications read by guessing ids. Scoping the
 * `where` clause by `userId` means the operation is incapable of touching another user's
 * rows even if a guard above it were removed.
 */

export const findForRecipient = async (
  recipientId: string,
  pagination: PaginationInput,
): Promise<Page<AppNotification>> => {
  const rows = await db.notification.findMany({
    where: { userId: recipientId },
    select: notificationSelect,
    // Matches the `@@index([userId, createdAt])` on the model; `id` is the stable tiebreak
    // that keeps cursor pagination from skipping rows created in the same millisecond.
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...cursorArgs(pagination),
  });

  return mapPage(buildPage(rows, pagination.limit), toAppNotification);
};

export const countUnread = (recipientId: string): Promise<number> =>
  db.notification.count({ where: { userId: recipientId, read: false } });

/**
 * Marks the recipient's unread notifications as read.
 *
 * Takes no id list. The original accepted one from the client, which is what made the
 * missing ownership check exploitable — and it was pointless besides, since the only caller
 * computed "every unread id I was just sent" and passed that back. Deriving the set on the
 * server from the session removes both the round trip and the attack surface.
 *
 * `read: false` in the predicate keeps this idempotent and cheap: a revisit with nothing
 * unread updates zero rows instead of rewriting the whole history.
 */
export const markAllRead = async (recipientId: string): Promise<number> => {
  const { count } = await db.notification.updateMany({
    where: { userId: recipientId, read: false },
    data: { read: true },
  });

  return count;
};
