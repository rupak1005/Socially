"use client";

import { RotateCcwIcon } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { CenteredShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ROUTES } from "@/lib/routes";

/**
 * Route-level error boundary.
 *
 * The app had none. Any thrown error — a database timeout, a failed `requireViewer()` — fell
 * through to Next's default error page, which in production is an unstyled "Application error:
 * a client-side exception has occurred" with no way forward.
 *
 * Deliberate choices:
 *   - `reset()` is offered first. Most failures here are transient (a cold database connection,
 *     a dropped request), and re-rendering the segment is the cheapest recovery.
 *   - `error.message` is *not* displayed. Messages that reach the client are already sanitised
 *     by the action boundary, but an error thrown outside it may carry internal detail, and a
 *     stack fragment is not information a user can act on. `error.digest` is shown instead: it
 *     is the identifier Next also writes to the server log, so a user can quote it in a report
 *     and it can actually be found.
 */
export default function ErrorBoundary({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  useEffect(() => {
    // Where an error reporter (Sentry, etc.) would be called. Logging to the console at least
    // means the failure is visible in development rather than silently swallowed.
    console.error("Route error:", error);
  }, [error]);

  return (
    <CenteredShell width="sm">
      <Card variant="panel" padding="none">
        <div className="px-6 py-10 text-center">
          <h1 className="text-base font-semibold tracking-title">Something went wrong</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            This page couldn&apos;t load. Trying again usually fixes it.
          </p>

          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <Button onClick={reset}>
              <RotateCcwIcon className="size-4" aria-hidden />
              Try again
            </Button>
            <Button variant="outline" asChild>
              <Link href={ROUTES.home}>Go home</Link>
            </Button>
          </div>

          {error.digest ? (
            <p className="mt-6 font-mono text-xs text-muted-foreground">
              Reference: {error.digest}
            </p>
          ) : null}
        </div>
      </Card>
    </CenteredShell>
  );
}
