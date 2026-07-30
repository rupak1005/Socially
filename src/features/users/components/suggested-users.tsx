import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSuggestions } from "@/features/users/api/user.actions";
import { UserRow } from "@/features/users/components/user-row";
import { ROUTES } from "@/lib/routes";

/**
 * "Who to follow" panel.
 *
 * An async Server Component that fetches its own data, which is what lets the page wrap it
 * in `<Suspense>` and stream the rest of the layout without waiting for this query. The
 * original was also async, but the page awaited it inline, so a slow suggestions query
 * delayed the entire feed.
 *
 * Returns `null` when there is nothing to suggest — a panel reading "Who to follow" above
 * an empty box is worse than no panel, and this is the one case where an empty state should
 * be absence rather than a message.
 */
export async function SuggestedUsers() {
  const suggestions = await getSuggestions();

  if (suggestions.length === 0) return null;

  return (
    <Card variant="panel" padding="compact">
      <CardHeader className="pb-0">
        <CardTitle className="text-sm font-semibold">Who to follow</CardTitle>
      </CardHeader>

      <CardContent className="px-2">
        <div className="space-y-0.5">
          {suggestions.map((user) => (
            <UserRow key={user.id} user={user} density="compact" />
          ))}
        </div>

        <Link
          href={ROUTES.explore}
          className="mt-2 flex items-center gap-1.5 rounded-md px-2 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Browse everyone
          <ArrowRightIcon className="size-3" aria-hidden />
        </Link>
      </CardContent>
    </Card>
  );
}
