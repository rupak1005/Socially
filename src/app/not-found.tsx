import Link from "next/link";

import { CenteredShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ROUTES } from "@/lib/routes";

/**
 * Application-level 404.
 *
 * The app previously had a `not-found.tsx` only inside `profile/[username]/`, so any other
 * unmatched URL hit Next's unstyled default page.
 */
export default function NotFound() {
  return (
    <CenteredShell width="sm">
      <Card variant="panel" padding="none">
        <div className="px-6 py-10 text-center">
          <p className="font-mono text-sm text-muted-foreground">404</p>
          <h1 className="mt-2 text-base font-semibold tracking-title">Page not found</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            The page you&apos;re looking for doesn&apos;t exist or has moved.
          </p>

          <Button asChild className="mt-6">
            <Link href={ROUTES.home}>Back to feed</Link>
          </Button>
        </div>
      </Card>
    </CenteredShell>
  );
}
