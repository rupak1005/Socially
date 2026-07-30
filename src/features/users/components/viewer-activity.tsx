import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getViewerActivity } from "@/features/users/api/user.actions";
import { formatCount } from "@/lib/format";

/**
 * The viewer's own activity summary.
 *
 * Styling note, because this is the clearest example of the visual change across the app:
 * the original was `bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/10
 * ... border-green-200/10 dark:border-green-800/50` with green heading text. A green
 * gradient panel communicates nothing — the numbers are not "good", they are just counts —
 * and green is already the semantic colour for *follows* elsewhere in the app, so reusing it
 * decoratively makes the semantic use ambiguous. It is now the same neutral panel as every
 * other card, which lets the numbers be the thing you look at.
 *
 * The underlying query also changed: `likesReceived` was computed by loading every post the
 * user had ever written (with a `_count.likes` on each) and summing in JavaScript. It is now
 * a single `count`.
 */
export async function ViewerActivity() {
  const activity = await getViewerActivity();
  if (!activity) return null;

  const rows = [
    { label: "Posts", value: activity.postCount },
    { label: "Likes received", value: activity.likesReceived },
    { label: "Followers", value: activity.followerCount },
    { label: "Following", value: activity.followingCount },
  ] as const;

  return (
    <Card variant="panel" padding="compact">
      <CardHeader className="pb-0">
        <CardTitle className="text-sm font-semibold">Your activity</CardTitle>
      </CardHeader>

      <CardContent>
        <dl className="space-y-2.5">
          {rows.map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-3">
              <dt className="text-xs text-muted-foreground">{row.label}</dt>
              {/* `tabular-nums` so the right-aligned column stays aligned across rows. */}
              <dd className="text-sm font-medium tabular-nums">{formatCount(row.value)}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
