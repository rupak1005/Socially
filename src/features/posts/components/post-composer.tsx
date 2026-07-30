"use client";

import { ImageIcon, SendIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { useId, useRef, useState, useTransition } from "react";

import { PendingButton } from "@/components/common/pending-button";
import { UserAvatar } from "@/components/common/user-avatar";
import { useRequiredViewer } from "@/components/providers/viewer-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { createPost } from "@/features/posts/api/post.actions";
import { POST_CONTENT_MAX_LENGTH } from "@/features/posts/model/post.schema";
import { disclosureVariants, SPRING, withReducedMotion } from "@/lib/motion";
import { notifyError, notifySuccess } from "@/lib/toast";
import { cn } from "@/lib/utils";

/**
 * The UploadThing dropzone is code-split.
 *
 * It pulls in `@uploadthing/react` and its dependencies, and it is needed only after the user
 * clicks "Photo" — which most posts never do. Loading it eagerly meant every visitor to the
 * home route downloaded and parsed the upload machinery to render a text box.
 *
 * `ssr: false` because the dropzone is browser-only (it needs `File`, drag events and
 * `XMLHttpRequest` progress); server-rendering it would produce markup that is immediately
 * replaced. The `loading` fallback reserves the panel's height so the composer does not jump
 * when the chunk arrives.
 */
const ImageUploadField = dynamic(
  () => import("@/features/posts/components/image-upload-field").then((m) => m.ImageUploadField),
  {
    ssr: false,
    loading: () => (
      <div className="h-28 animate-pulse rounded-lg border border-dashed bg-muted/40" />
    ),
  },
);

/**
 * New-post composer.
 *
 * Behaviour the original lacked:
 *   - A character counter, which appears only in the last 20% of the budget. A counter
 *     that is always visible is nagging; one that appears as you approach the limit is
 *     information. The server enforces the same constant, so the two cannot disagree.
 *   - Failure handling. The original checked `result?.success` and, on failure, did nothing
 *     at all: no toast, no restored text, no indication the post had not been created.
 *   - The image upload panel animating open rather than snapping in and shoving the
 *     composer's buttons down the page.
 *
 * `useTransition` with a direct action call rather than `<form action>` + `useActionState`:
 * this form cannot work without JavaScript regardless (the upload widget is client-only), so
 * progressive enhancement buys nothing here, and owning the pending state keeps the
 * optimistic reset — clearing the textarea only after the server confirms — explicit.
 */
export function PostComposer() {
  const viewer = useRequiredViewer();
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isPosting, startPosting] = useTransition();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fieldId = useId();
  const shouldReduceMotion = useReducedMotion() ?? false;

  const trimmed = content.trim();
  const remaining = POST_CONTENT_MAX_LENGTH - trimmed.length;
  const isOverLimit = remaining < 0;
  const canSubmit = (trimmed.length > 0 || imageUrl !== null) && !isOverLimit && !isPosting;

  const handleSubmit = () => {
    if (!canSubmit) return;

    startPosting(() => {
      void createPost({ content: trimmed, imageUrl }).then((result) => {
        if (!result.ok) {
          // The user's text is intentionally left in place so a retry costs nothing.
          notifyError(result.error);
          return;
        }

        setContent("");
        setImageUrl(null);
        setIsUploadOpen(false);
        notifySuccess("Post published");
        // Return focus to the composer: after a successful post the most likely next
        // action is another one, and focus otherwise falls to the top of the document.
        textareaRef.current?.focus();
      });
    });
  };

  return (
    <Card variant="panel" padding="none">
      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex gap-3">
          <UserAvatar
            username={viewer.username}
            name={viewer.name}
            image={viewer.image}
            size="md"
            href={false}
          />

          <label htmlFor={fieldId} className="sr-only">
            What&apos;s on your mind?
          </label>
          <Textarea
            id={fieldId}
            ref={textareaRef}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                event.preventDefault();
                handleSubmit();
              }
            }}
            placeholder="What's on your mind?"
            rows={2}
            disabled={isPosting}
            aria-invalid={isOverLimit}
            aria-describedby={`${fieldId}-counter`}
            className="min-h-[4.5rem] resize-none border-none px-0 py-1.5 text-[0.9375rem] shadow-none focus-visible:ring-0"
          />
        </div>

        <AnimatePresence initial={false}>
          {isUploadOpen || imageUrl ? (
            <motion.div
              initial="collapsed"
              animate="expanded"
              exit="collapsed"
              variants={disclosureVariants}
              transition={withReducedMotion(SPRING.layout, shouldReduceMotion)}
              className="overflow-hidden"
            >
              <ImageUploadField
                value={imageUrl}
                onChange={(url) => {
                  setImageUrl(url);
                  if (!url) setIsUploadOpen(false);
                }}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div className="flex items-center justify-between gap-3 border-t pt-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsUploadOpen((open) => !open)}
            disabled={isPosting || imageUrl !== null}
            aria-expanded={isUploadOpen || imageUrl !== null}
            className="-ml-2 text-muted-foreground hover:text-foreground"
          >
            <ImageIcon className="size-4" aria-hidden />
            Photo
          </Button>

          <div className="flex items-center gap-3">
            {/* Announced politely so a screen-reader user approaching the limit hears it,
                without the counter being read out on every keystroke. */}
            <span
              id={`${fieldId}-counter`}
              aria-live="polite"
              className={cn(
                "text-xs tabular-nums transition-opacity",
                remaining > POST_CONTENT_MAX_LENGTH * 0.2
                  ? "text-muted-foreground opacity-0"
                  : isOverLimit
                    ? "text-destructive"
                    : "text-muted-foreground",
              )}
            >
              {remaining}
            </span>

            <PendingButton
              size="sm"
              isPending={isPosting}
              pendingLabel="Publishing post"
              disabled={!canSubmit}
              onClick={handleSubmit}
            >
              {isPosting ? null : <SendIcon className="size-3.5" aria-hidden />}
              Post
            </PendingButton>
          </div>
        </div>
      </div>
    </Card>
  );
}
