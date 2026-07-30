import { FileTextIcon, HeartIcon } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getAuthorPostsPage, getLikedPostsPage } from "@/features/posts/api/post.actions";
import { PostList } from "@/features/posts/components/post-list";
import { loadMoreAuthorPosts, loadMoreLikedPosts } from "@/features/posts/components/load-more";

/**
 * Posts / Likes tabs on a profile.
 *
 * Both tabs render the same `PostList` as the home feed, differing only in which pager they
 * are given — which is the payoff for making `loadMore` an injected prop. The original had
 * three separate `posts.map(...)` blocks with three different empty states and no pagination
 * anywhere, so a prolific user's profile loaded their entire history (with every comment on
 * every post) in one response.
 *
 * `.bind(null, userId)` partially applies the Server Action. Next serialises the bound
 * argument along with the action reference, which is the supported way to pass a scoped action
 * across the Server → Client boundary; a plain closure would not be serialisable.
 */
export async function ProfileTabs({ userId }: { readonly userId: string }) {
  const [posts, likedPosts] = await Promise.all([
    getAuthorPostsPage(userId),
    getLikedPostsPage(userId),
  ]);

  return (
    <Tabs defaultValue="posts" className="w-full">
      <TabsList className="h-auto w-full justify-start gap-1 rounded-none border-b bg-transparent p-0">
        <ProfileTabTrigger value="posts" icon={FileTextIcon} label="Posts" />
        <ProfileTabTrigger value="likes" icon={HeartIcon} label="Likes" />
      </TabsList>

      <TabsContent value="posts" className="mt-5">
        <PostList
          initialPage={posts}
          loadMore={loadMoreAuthorPosts.bind(null, userId)}
          label="Posts by this person"
          emptyState={
            <EmptyState icon={FileTextIcon} title="No posts yet" className="rounded-xl border" />
          }
        />
      </TabsContent>

      <TabsContent value="likes" className="mt-5">
        <PostList
          initialPage={likedPosts}
          loadMore={loadMoreLikedPosts.bind(null, userId)}
          label="Posts this person liked"
          emptyState={
            <EmptyState icon={HeartIcon} title="No likes yet" className="rounded-xl border" />
          }
        />
      </TabsContent>
    </Tabs>
  );
}

/**
 * Tab trigger styled as an underlined tab.
 *
 * Extracted because the original repeated an eleven-class string per trigger, and the two
 * copies had already diverged — one carried `rounded-lg` before `data-[state=active]` and the
 * other after, producing subtly different corner rendering on the active tab.
 */
function ProfileTabTrigger({
  value,
  icon: Icon,
  label,
}: {
  readonly value: string;
  readonly icon: typeof FileTextIcon;
  readonly label: string;
}) {
  return (
    <TabsTrigger
      value={value}
      className="-mb-px gap-2 rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm font-medium text-muted-foreground shadow-none data-[state=active]:border-foreground data-[state=active]:text-foreground data-[state=active]:shadow-none"
    >
      <Icon className="size-4" aria-hidden />
      {label}
    </TabsTrigger>
  );
}
