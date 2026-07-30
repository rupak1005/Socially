"use client";

import { SignInButton } from "@clerk/nextjs";
import { LogInIcon, SendIcon } from "lucide-react";
import { useId, useState } from "react";

import { PendingButton } from "@/components/common/pending-button";
import { UserAvatar } from "@/components/common/user-avatar";
import { useViewer } from "@/components/providers/viewer-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { usePostComments } from "@/features/posts/hooks/use-post-comments";
import { authorDisplayName, type PostComment } from "@/features/posts/model/post";
import { COMMENT_CONTENT_MAX_LENGTH } from "@/features/posts/model/post.schema";
import { formatAbsoluteTimestamp, formatTimestamp } from "@/lib/format";

/**
 * Comment thread with composer.
 *
 * Loads its own data on first disclosure (see `usePostComments`), which is what lets the
 * feed query stop shipping every comment on every post.
 *
 * Three states are handled explicitly, which the original had none of: loading (skeletons
 * sized to the real content, so the panel does not jump when data arrives), error (with a
 * retry, rather than an empty list that looks like "no comments"), and empty.
 */

interface PostCommentThreadProps {
  readonly postId: string;
  readonly id: string;
  readonly isOpen: boolean;
}

export function PostCommentThread({ postId, id, isOpen }: PostCommentThreadProps) {
  const viewer = useViewer();
  const { comments, state, isSubmitting, submit, retry } = usePostComments(postId, isOpen);

  return (
    <div id={id} className="space-y-4 border-t border-border/70 pt-4">
      {state === "loading" ? <CommentSkeletons /> : null}

      {state === "error" ? (
        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>Couldn&apos;t load comments.</span>
          <Button variant="outline" size="sm" onClick={retry}>
            Try again
          </Button>
        </div>
      ) : null}

      {state === "loaded" && comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No comments yet.</p>
      ) : null}

      {comments.length > 0 ? (
        // `aria-live="polite"` so a comment the viewer just posted is announced, without
        // interrupting whatever the screen reader is currently saying.
        <ul className="space-y-4" aria-live="polite">
          {comments.map((comment) => (
            <CommentRow key={comment.id} comment={comment} />
          ))}
        </ul>
      ) : null}

      {viewer ? (
        <CommentComposer viewer={viewer} isSubmitting={isSubmitting} onSubmit={submit} />
      ) : (
        <div className="flex justify-center rounded-lg border border-dashed bg-muted/40 p-4">
          <SignInButton mode="modal">
            <Button variant="outline" size="sm">
              <LogInIcon className="size-4" aria-hidden />
              Sign in to comment
            </Button>
          </SignInButton>
        </div>
      )}
    </div>
  );
}

function CommentRow({ comment }: { readonly comment: PostComment }) {
  return (
    <li className="flex gap-3">
      <UserAvatar
        username={comment.author.username}
        name={comment.author.name}
        image={comment.author.image}
        size="sm"
      />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-sm font-medium">{authorDisplayName(comment.author)}</span>
          <span className="text-xs text-muted-foreground">@{comment.author.username}</span>
          <span className="text-xs text-muted-foreground" aria-hidden>
            ·
          </span>
          {/* The original rendered this timestamp as an empty span with the call to
              formatDistanceToNow commented out, so every comment showed a stray "·". */}
          <time
            dateTime={comment.createdAt.toISOString()}
            title={formatAbsoluteTimestamp(comment.createdAt)}
            className="text-xs text-muted-foreground"
          >
            {formatTimestamp(comment.createdAt)}
          </time>
        </div>

        <p className="mt-0.5 text-sm leading-relaxed">{comment.content}</p>
      </div>
    </li>
  );
}

function CommentComposer({
  viewer,
  isSubmitting,
  onSubmit,
}: {
  readonly viewer: NonNullable<ReturnType<typeof useViewer>>;
  readonly isSubmitting: boolean;
  readonly onSubmit: (content: string) => Promise<boolean>;
}) {
  const [content, setContent] = useState("");
  const labelId = useId();
  const trimmed = content.trim();
  const isOverLimit = trimmed.length > COMMENT_CONTENT_MAX_LENGTH;

  const handleSubmit = async () => {
    if (trimmed.length === 0 || isOverLimit) return;
    // Only clear on success — clearing unconditionally destroys the user's text when the
    // request fails, which is what the original did.
    if (await onSubmit(trimmed)) setContent("");
  };

  return (
    <div className="flex gap-3">
      <UserAvatar
        username={viewer.username}
        name={viewer.name}
        image={viewer.image}
        size="sm"
        href={false}
      />

      <div className="flex-1 space-y-2">
        <label id={labelId} className="sr-only" htmlFor={`${labelId}-input`}>
          Write a comment
        </label>
        <Textarea
          id={`${labelId}-input`}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          onKeyDown={(event) => {
            // Cmd/Ctrl+Enter submits. Plain Enter inserts a newline, because a comment box
            // that submits on Enter loses multi-line comments.
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.preventDefault();
              void handleSubmit();
            }
          }}
          placeholder="Write a comment…"
          rows={2}
          className="min-h-[4.5rem] resize-none text-sm"
          aria-invalid={isOverLimit}
          aria-describedby={isOverLimit ? `${labelId}-error` : undefined}
        />

        <div className="flex items-center justify-between gap-3">
          {isOverLimit ? (
            <p id={`${labelId}-error`} className="text-xs text-destructive">
              {trimmed.length - COMMENT_CONTENT_MAX_LENGTH} characters over the limit
            </p>
          ) : (
            <span className="text-xs text-muted-foreground">
              <kbd className="font-sans">⌘↵</kbd> to send
            </span>
          )}

          <PendingButton
            size="sm"
            isPending={isSubmitting}
            pendingLabel="Posting comment"
            disabled={trimmed.length === 0 || isOverLimit || isSubmitting}
            onClick={() => void handleSubmit()}
          >
            {isSubmitting ? null : <SendIcon className="size-3.5" aria-hidden />}
            Comment
          </PendingButton>
        </div>
      </div>
    </div>
  );
}

/** Skeletons mirror the real row's geometry so nothing shifts when content replaces them. */
function CommentSkeletons() {
  return (
    <div className="space-y-4" aria-hidden>
      {[0, 1].map((index) => (
        <div key={index} className="flex gap-3">
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2 py-0.5">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-3 w-full max-w-sm" />
          </div>
        </div>
      ))}
    </div>
  );
}
