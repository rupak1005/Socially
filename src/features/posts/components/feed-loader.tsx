import type { ReactNode } from "react";

import { getFeedPage } from "@/features/posts/api/post.actions";
import { PostList } from "@/features/posts/components/post-list";

import { loadMoreFeed } from "./load-more";

/**
 * Server Component that fetches the first feed page.
 *
 * Exists as a separate component purely so the `await` sits *inside* a `<Suspense>` boundary.
 * If the page awaited the query itself, the whole route — composer, sidebar, header — would
 * wait for it before sending any HTML, and the `<Suspense>` fallback would never be reachable.
 * Pushing the await one component down is what makes streaming actually stream.
 */
export async function FeedLoader({ emptyState }: { readonly emptyState: ReactNode }) {
  const initialPage = await getFeedPage();

  return (
    <PostList
      initialPage={initialPage}
      loadMore={loadMoreFeed}
      emptyState={emptyState}
      label="Post feed"
    />
  );
}
