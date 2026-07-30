import type { Metadata } from "next";
import { Suspense } from "react";

import { CenteredShell } from "@/components/layout/page-shell";
import { NotificationList } from "@/features/notifications/components/notification-list";
import { NotificationSkeleton } from "@/features/notifications/components/notification-skeleton";
import {
  getNotificationsPage,
  getUnreadCount,
} from "@/features/notifications/api/notification.actions";
import { requireViewer } from "@/server/auth/viewer";

export const metadata: Metadata = {
  title: "Notifications",
};

/**
 * Notification inbox.
 *
 * Converted from a fully client-rendered page into a Server Component with a client island.
 * The original carried `"use client"` at the top and fetched its data in a `useEffect`, which
 * meant the route returned an empty shell and then waterfalled: render → effect → fetch →
 * render. Nothing was in the initial HTML.
 *
 * `requireViewer()` at the top is the authorisation gate. The original page rendered its full
 * chrome for signed-out visitors and simply showed an empty list, because `getNotifications`
 * returned `[]` when unauthenticated — so "you are not signed in" and "you have no
 * notifications" were presented identically.
 */
export default async function NotificationsPage() {
  // Throws if signed out; the route's `error.tsx` renders the sign-in prompt.
  await requireViewer();

  return (
    <CenteredShell>
      <Suspense fallback={<NotificationSkeleton />}>
        <NotificationsLoader />
      </Suspense>
    </CenteredShell>
  );
}

async function NotificationsLoader() {
  // Independent queries, issued together rather than sequentially.
  const [page, unreadCount] = await Promise.all([getNotificationsPage(), getUnreadCount()]);

  return <NotificationList initialPage={page} initialUnreadCount={unreadCount} />;
}
