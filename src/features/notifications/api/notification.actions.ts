"use server";

import { z } from "zod";

import * as repository from "@/features/notifications/api/notification.repository";
import type { AppNotification } from "@/features/notifications/model/notification";
import { defineAction } from "@/server/action/define-action";
import { getViewer } from "@/server/auth/viewer";
import { revalidateNotifications } from "@/server/cache";
import { paginationInput, type Page } from "@/server/db/pagination";

/**
 * Notification server actions.
 *
 * All `auth: "required"`: a notification belongs to exactly one recipient, so there is no
 * meaningful anonymous read. The original `getNotifications` did check for a viewer, but
 * `markNotificationsAsRead` did not check anything at all.
 */

export const fetchNotifications = defineAction({
  name: "notifications.list",
  auth: "required",
  input: paginationInput,
  handler: ({ input, ctx }): Promise<Page<AppNotification>> =>
    repository.findForRecipient(ctx.viewer.id, input),
});

/**
 * Marks the viewer's notifications read.
 *
 * Note the empty input schema: the caller cannot name *which* notifications to mark. The set
 * is derived on the server from the session, which is what makes the operation impossible to
 * point at somebody else's rows.
 */
export const markAllRead = defineAction({
  name: "notifications.markAllRead",
  auth: "required",
  input: z.object({}).default({}),
  rateLimit: "toggle",
  handler: async ({ ctx }): Promise<{ markedRead: number }> => {
    const markedRead = await repository.markAllRead(ctx.viewer.id);

    // Only invalidate when something actually changed. Revisiting a fully-read inbox
    // otherwise re-renders the route on every mount for no reason.
    if (markedRead > 0) revalidateNotifications();

    return { markedRead };
  },
});

// ── Server-side reads for React Server Components ────────────────────────────

export const getNotificationsPage = async (): Promise<Page<AppNotification>> => {
  const viewer = await getViewer();
  if (!viewer) return { items: [], nextCursor: null };
  return repository.findForRecipient(viewer.id, paginationInput.parse({}));
};

export const getUnreadCount = async (): Promise<number> => {
  const viewer = await getViewer();
  if (!viewer) return 0;
  return repository.countUnread(viewer.id);
};
