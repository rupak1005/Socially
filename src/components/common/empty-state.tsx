import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Empty state.
 *
 * The app had four hand-rolled empty states with four different treatments: a 96px circle
 * containing an inline hand-written SVG on the feed, a bare centred sentence on the profile
 * tabs, a different bare sentence on notifications, and an icon-plus-text variant on
 * explore. Empty states are the *first* thing a new user sees, so inconsistency there is
 * disproportionately visible.
 *
 * One component, three deliberate choices:
 *   - The icon is muted and small. A large decorative illustration competes with the
 *     action the user should take.
 *   - The action is optional and always last, so the reading order is
 *     what-happened → why → what-to-do.
 *   - `role="status"` so a screen reader announces the empty result after a filter or
 *     search changes it, rather than leaving the user to guess that nothing matched.
 */

interface EmptyStateProps {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly description?: string;
  readonly action?: ReactNode;
  readonly className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      role="status"
      className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}
    >
      <div className="mb-4 grid size-11 place-items-center rounded-full bg-muted/60 text-muted-foreground">
        <Icon className="size-5" aria-hidden />
      </div>

      <p className="text-sm font-medium text-foreground">{title}</p>

      {description ? (
        <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      ) : null}

      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
