import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Page layout primitives.
 *
 * The original nested two grids. The root layout rendered `max-w-7xl > grid-cols-12` with the
 * sidebar at `col-span-3` and `children` at `col-span-9`; `page.tsx` then rendered *another*
 * `max-w-7xl > grid-cols-12` inside that 9-column cell, with content at `col-span-8` and a
 * second sidebar at `col-span-4`. So the feed occupied 9/12 × 8/12 = half the container, the
 * inner sidebar got a sixth of it, and two `max-w-7xl` constraints fought each other. That is
 * why the app looked cramped at every width.
 *
 * One grid, declared once, and routes choose a shape. Making the layout a component the route
 * composes — rather than something the root layout imposes on every route — also means
 * `/notifications` no longer pays for a sidebar it does not want.
 *
 * These are *pure layout*: no data fetching, no server imports. The sidebar arrives as a node
 * from the route, which is what allows a client component (`error.tsx`) to use `CenteredShell`.
 * The first build attempt failed on exactly this — the shell imported `Sidebar`, which reached
 * `server-only` code, so using the shell from the error boundary pulled the server chain into a
 * client bundle. Inverting the dependency fixes it structurally rather than by duplicating the
 * layout.
 *
 * `max-w-6xl` (1152px) not `max-w-7xl` (1280px): at 1280px the feed column exceeds the ~75
 * character measure where line length starts to hurt readability.
 */

const CONTAINER = "mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8";

/**
 * Content plus sidebar. Below `lg` the sidebar stacks *after* the content, because on a phone
 * the feed is the reason the user opened the page.
 */
export function FeedShell({
  children,
  sidebar,
}: {
  readonly children: ReactNode;
  readonly sidebar?: ReactNode;
}) {
  return (
    <div className={CONTAINER}>
      <div
        className={cn(
          "grid grid-cols-1 gap-6",
          sidebar ? "lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-8" : "mx-auto max-w-2xl",
        )}
      >
        {/* `minmax(0, 1fr)` rather than `1fr`: without the zero minimum, a long unbroken string
            in a post forces the column past its share and overflows the grid. */}
        <div className="min-w-0">{children}</div>

        {sidebar ? (
          <aside aria-label="Sidebar" className="lg:sticky lg:top-20 lg:self-start">
            {sidebar}
          </aside>
        ) : null}
      </div>
    </div>
  );
}

/** Single centred column, for pages that are their own focus (a profile, an error). */
export function CenteredShell({
  children,
  width = "md",
  className,
}: {
  readonly children: ReactNode;
  readonly width?: "sm" | "md";
  readonly className?: string;
}) {
  return (
    <div className={cn(CONTAINER, className)}>
      <div className={cn("mx-auto w-full", width === "sm" ? "max-w-md" : "max-w-2xl")}>
        {children}
      </div>
    </div>
  );
}
