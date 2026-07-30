/**
 * Public surface of the notifications feature.
 */

export { NotificationList } from "./components/notification-list";
export { NotificationSkeleton } from "./components/notification-skeleton";

export type { AppNotification, NotificationKind } from "./model/notification";

export { getNotificationsPage, getUnreadCount } from "./api/notification.actions";
