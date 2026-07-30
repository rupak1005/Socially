import Link from "next/link";

import { CenteredShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ROUTES } from "@/lib/routes";

/**
 * Profile-specific 404.
 *
 * Rewritten from the original, which had three problems:
 *   - Two buttons that both linked to `/`, one labelled "Back to Home" with a home icon and
 *     the other "Home" with a *back arrow*. The second implied browser-back and did something
 *     else, which is worse than having no second button.
 *   - An `8xl` "404" as the largest element on the page, so the loudest thing was the least
 *     useful. The message now leads.
 *   - An unescaped apostrophe in `you're`, which is a JSX lint error.
 */
export default function ProfileNotFound() {
  return (
    <CenteredShell width="sm">
      <Card variant="panel" padding="none">
        <div className="px-6 py-10 text-center">
          <p className="font-mono text-sm text-muted-foreground">404</p>
          <h1 className="mt-2 text-base font-semibold tracking-title">Account not found</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            There&apos;s no account with that username. It may have been changed or deleted.
          </p>

          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <Button asChild>
              <Link href={ROUTES.explore}>Browse people</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={ROUTES.home}>Back to feed</Link>
            </Button>
          </div>
        </div>
      </Card>
    </CenteredShell>
  );
}
