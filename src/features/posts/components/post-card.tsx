"use client";

import { useId, useState, useTransition } from "react";

import { cardVariants } from "@/components/ui/card";
import { deletePost } from "@/features/posts/api/post.actions";
import { PostActions } from "@/features/posts/components/post-actions";
import { PostCommentThread } from "@/features/posts/components/post-comment-thread";
import { PostHeader } from "@/features/posts/components/post-header";
import { PostMedia } from "@/features/posts/components/post-media";
import { DeletePostDialog } from "@/features/posts/components/delete-post-dialog";
import { useOptimisticLike } from "@/features/posts/hooks/use-optimistic-like";
import type { Post } from "@/features/posts/model/post";
import { notifyError, notifySuccess } from "@/lib/toast";
import { cn } from "@/lib/utils";

/**
 * A single post.
 *
 * Composed from five focused pieces rather than one 231-line component. The split follows
 * the state each piece needs — header and media are pure presentation and stay server-
 * renderable; actions and the comment thread own interaction — so the interactive surface
 * is as small as it can be.
 *
 * The prop change that matters: this takes a `Post` (a domain type) and no longer takes a
 * `dbUserId` for the caller to supply. Ownership arrives pre-computed as
 * `post.viewerIsAuthor`, resolved on the server against the actual session. The profile
 * page previously passed the *profile owner's* id as `dbUserId`, so on anyone else's
 * profile every post appeared to be the viewer's own: the delete button rendered on posts
 * they did not own, and like state showed the profile owner's likes. Removing the prop
 * removes the possibility of getting it wrong.
 */

interface PostCardProps {
  readonly post: Post;
}

export function PostCard({ post }: PostCardProps) {
  const like = useOptimisticLike(post);
  const [isThreadOpen, setIsThreadOpen] = useState(false);
  const [isDeleting, startDelete] = useTransition();
  // `useId` keeps `aria-controls` unique across every post on the page.
  const threadId = `${useId()}-comments`;

  const handleDelete = () => {
    startDelete(() => {
      void deletePost({ postId: post.id }).then((result) => {
        if (!result.ok) {
          notifyError(result.error);
          return;
        }
        notifySuccess("Post deleted");
      });
    });
  };

  return (
    // `<article>` rather than a `<div>`: a post is independently meaningful content, so
    // screen readers can navigate the feed by article landmark. `cardVariants` gives the
    // panel styling without forcing the wrapper to be `Card`'s `<div>`.
    <article
      aria-busy={isDeleting}
      className={cn(
        cardVariants({ variant: "panel", padding: "none" }),
        "transition-opacity",
        isDeleting && "pointer-events-none opacity-55",
      )}
    >
      <div className="space-y-3 p-4 sm:p-5">
        <PostHeader
          author={post.author}
          createdAt={post.createdAt}
          action={
            post.viewerIsAuthor ? (
              <DeletePostDialog isDeleting={isDeleting} onConfirm={handleDelete} />
            ) : undefined
          }
        />

        {post.content ? (
          // `whitespace-pre-line` preserves the line breaks the author typed. Without it a
          // multi-paragraph post collapsed into one run of text.
          <p className="text-[0.9375rem] leading-relaxed whitespace-pre-line">{post.content}</p>
        ) : null}

        {post.imageUrl ? <PostMedia src={post.imageUrl} caption={post.content} /> : null}

        <div className="pt-1">
          <PostActions
            like={like}
            commentCount={post.commentCount}
            isThreadOpen={isThreadOpen}
            onToggleThread={() => setIsThreadOpen((open) => !open)}
            threadId={threadId}
          />
        </div>

        {/* Mounted only when open: the thread fetches on mount, so keeping it mounted and
            hidden would fetch comments for every post in the feed. */}
        {isThreadOpen ? (
          <PostCommentThread postId={post.id} id={threadId} isOpen={isThreadOpen} />
        ) : null}
      </div>
    </article>
  );
}
