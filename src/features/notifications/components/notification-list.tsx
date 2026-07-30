"use client";

import { BellIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, useTransition } from "react";

import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchNotifications, markAllRead } from "@/features/notifications/api/notification.actions";
import { NotificationItem } from "@/features/notifications/components/notification-item";
import type { AppNotification } from "@/features/notifications/model/notification";
import { listItemVariants, SPRING, staggerDelay, withReducedMotion } from "@/lib/motion";
import { notifyError } from "@/lib/toast";
import type { Page } from "@/server/db/pagination";

/**
 * Notification inbox.
 *
 * Restructured from a fully client-side page into a server-rendered list with a thin client
 * island. The original was `"use client"` with a `useEffect` that called `getNotifications()`
 * on mount, which meant:
 *   - nothing in the initial HTML, so the page was a skeleton until a round trip completed;
 *   - a request waterfall (render → effect → fetch → render) instead of one server render;
 *   - the whole list, its icons and its date formatting in the client bundle.
 *
 * The first page now arrives with the document. This component owns only pagination and the
 * mark-as-read side effect.
 *
 * Read state is applied optimistically to the *rendered* rows on mount while the server call
 * runs, so the unread highlight fades once rather than persisting until a manual refresh
 * (the original marked rows read in the database but never updated what was on screen, so
 * the badges stayed until you navigated away and back).
 */

interface NotificationListProps {
  readonly initialPage: Page<AppNotification>;
  readonly initialUnreadCount: number;
}

export function NotificationList({ initialPage, initialUnreadCount }: NotificationListProps) {
  const [items, setItems] = useState<readonly AppNotification[]>(initialPage.items);
  const [cursor, setCursor] = useState(initialPage.nextCursor);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [isLoadingMore, startLoadingMore] = useTransition();
  const [animateFrom, setAnimateFrom] = useState(initialPage.items.length);
  const shouldReduceMotion = useReducedMotion() ?? false;

  // Guards against Strict Mode's double effect invocation firing the mutation twice.
  const hasMarkedRead = useRef(false);

  useEffect(() => {
    if (hasMarkedRead.current || initialUnreadCount === 0) return;
    hasMarkedRead.current = true;

    void markAllRead({}).then((result) => {
      if (!result.ok) {
        // Non-blocking: failing to mark read is a nuisance, not something to interrupt for.
        // The rows simply stay highlighted, which is the honest representation of the state.
        return;
      }

      if (result.data.markedRead > 0) {
        setItems((current) => current.map((item) => ({ ...item, read: true })));
        setUnreadCount(0);
      }
    });
  }, [initialUnreadCount]);

  const loadMore = () => {
    if (!cursor || isLoadingMore) return;

    startLoadingMore(() => {
      void fetchNotifications({ cursor }).then((result) => {
        if (!result.ok) {
          notifyError(result.error);
          return;
        }

        setAnimateFrom(items.length);
        setItems((current) => {
          const seen = new Set(current.map((item) => item.id));
          return [...current, ...result.data.items.filter((item) => !seen.has(item.id))];
        });
        setCursor(result.data.nextCursor);
      });
    });
  };

  return (
    <div className="space-y-4">
      <Card variant="panel" padding="none">
        <CardHeader className="flex-row items-center justify-between gap-2 border-b py-4">
          <CardTitle className="text-sm font-semibold">Notifications</CardTitle>
          {unreadCount > 0 ? (
            <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-medium text-brand-foreground tabular-nums">
              {unreadCount} new
            </span>
          ) : null}
        </CardHeader>

        <CardContent className="p-0">
          {items.length === 0 ? (
            <EmptyState
              icon={BellIcon}
              title="No notifications"
              description="When someone likes, comments on, or follows you, it'll show up here."
            />
          ) : (
            <ul className="divide-y divide-border/60">
              {items.map((notification, index) => {
                const shouldAnimate = index >= animateFrom;

                return (
                  <motion.li
                    key={notification.id}
                    initial={shouldAnimate ? "hidden" : false}
                    animate="visible"
                    variants={listItemVariants}
                    transition={withReducedMotion(
                      { ...SPRING.enter, delay: staggerDelay(index - animateFrom) },
                      shouldReduceMotion,
                    )}
                  >
                    <NotificationItem notification={notification} />
                  </motion.li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {cursor ? (
        <div className="flex justify-center pb-6">
          <Button
            variant="outline"
            onClick={loadMore}
            disabled={isLoadingMore}
            aria-busy={isLoadingMore}
            className="min-w-40"
          >
            {isLoadingMore ? "Loading…" : "Load more"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
