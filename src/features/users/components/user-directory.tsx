"use client";

import { SearchIcon, UsersIcon, XIcon } from "lucide-react";
import { useCallback, useDeferredValue, useMemo, useState, useTransition } from "react";

import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { fetchDirectory } from "@/features/users/api/user.actions";
import { UserRow } from "@/features/users/components/user-row";
import { pluralize } from "@/lib/format";
import { notifyError } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { UserSummary } from "@/features/users/model/user";
import type { Page } from "@/server/db/pagination";

/**
 * Searchable, paginated user directory.
 *
 * The original filtered a client-side array of *every user in the database*, which is a
 * design that works until it doesn't: the server sent every user's bio, location, website
 * and join date on every page load, and the search only ever matched within that payload.
 * Search is now a server query, and results are paginated.
 *
 * Two React details doing real work here:
 *
 *   - `useDeferredValue` on the query keeps typing responsive. The input updates
 *     synchronously (so the caret never lags), while the list re-renders at deferred
 *     priority. This replaces a debounce: no timer to tune, no trailing-edge delay, and
 *     React can abandon a stale render rather than completing work for a query the user has
 *     already changed.
 *   - `useTransition` marks the fetch as non-urgent, so the previous results stay on screen
 *     instead of being replaced by a spinner — the "stale-while-revalidate" feel.
 *
 * The stats cards from the original are gone. Two of the three were fabricated: "Active
 * Today" and "New This Week" were derived from `createdAt` (account creation) and presented
 * as activity, so a user who signed up yesterday and never returned was counted as active.
 * A metric that is wrong is worse than a metric that is absent.
 */

interface UserDirectoryProps {
  readonly initialPage: Page<UserSummary>;
}

export function UserDirectory({ initialPage }: UserDirectoryProps) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(initialPage);
  const [isPending, startTransition] = useTransition();
  const deferredQuery = useDeferredValue(query);

  // True while the rendered list corresponds to an older query than the input.
  const isStale = query !== deferredQuery || isPending;

  const runSearch = useCallback((nextQuery: string) => {
    startTransition(() => {
      void fetchDirectory({ query: nextQuery }).then((result) => {
        if (!result.ok) {
          notifyError(result.error);
          return;
        }
        setPage(result.data);
      });
    });
  }, []);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    runSearch(value.trim());
  };

  const loadMore = useCallback(() => {
    if (!page.nextCursor || isPending) return;
    const cursor = page.nextCursor;

    startTransition(() => {
      void fetchDirectory({ query: deferredQuery.trim(), cursor }).then((result) => {
        if (!result.ok) {
          notifyError(result.error);
          return;
        }

        setPage((current) => {
          const seen = new Set(current.items.map((user) => user.id));
          return {
            items: [...current.items, ...result.data.items.filter((user) => !seen.has(user.id))],
            nextCursor: result.data.nextCursor,
          };
        });
      });
    });
  }, [deferredQuery, isPending, page.nextCursor]);

  const resultLabel = useMemo(
    () =>
      deferredQuery.length > 0
        ? `${pluralize(page.items.length, "result")} for "${deferredQuery}"`
        : pluralize(page.items.length, "person", "people"),
    [deferredQuery, page.items.length],
  );

  return (
    <div className="space-y-4">
      <div className="relative">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <label htmlFor="directory-search" className="sr-only">
          Search people by name or username
        </label>
        <Input
          id="directory-search"
          type="search"
          value={query}
          onChange={(event) => handleQueryChange(event.target.value)}
          placeholder="Search people…"
          autoComplete="off"
          className="h-10 pr-10 pl-9"
        />
        {query.length > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => handleQueryChange("")}
            aria-label="Clear search"
            className="absolute top-1/2 right-1 size-8 -translate-y-1/2"
          >
            <XIcon className="size-3.5" aria-hidden />
          </Button>
        ) : null}
      </div>

      <Card variant="panel" padding="none">
        <CardHeader className="flex-row items-center justify-between gap-2 border-b py-4">
          <CardTitle className="text-sm font-semibold">People</CardTitle>
          {/* `aria-live` announces the new count after a search, which is the only feedback
              a screen-reader user gets that filtering happened. */}
          <span aria-live="polite" className="text-xs text-muted-foreground">
            {resultLabel}
          </span>
        </CardHeader>

        {/* Dimming rather than unmounting during a fetch keeps the previous results
            readable and the scroll position intact. */}
        <CardContent className={cn("p-0 transition-opacity", isStale && "opacity-60")}>
          {page.items.length === 0 ? (
            <EmptyState
              icon={UsersIcon}
              title={deferredQuery.length > 0 ? "No matches" : "Nobody here yet"}
              description={
                deferredQuery.length > 0
                  ? "Try a different name or username."
                  : "Once people join, they'll show up here."
              }
            />
          ) : (
            <ul className="divide-y divide-border/60">
              {page.items.map((user) => (
                <li key={user.id}>
                  <UserRow user={user} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {page.nextCursor ? (
        <div className="flex justify-center pb-6">
          <Button
            variant="outline"
            onClick={loadMore}
            disabled={isPending}
            aria-busy={isPending}
            className="min-w-40"
          >
            {isPending ? "Loading…" : "Load more"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
