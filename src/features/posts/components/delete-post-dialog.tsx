"use client";

import { Trash2Icon } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/**
 * Destructive confirmation for deleting a post.
 *
 * Changes from the original `DeleteAlertDialog`:
 *   - The trigger had no accessible name: an icon-only button whose entire content was an
 *     `<svg>`, so it was announced as just "button". It now has an `aria-label` naming the
 *     specific object being deleted, which matters when a feed contains many of them.
 *   - The confirm button used hardcoded `bg-red-500 hover:bg-red-600`, bypassing the theme
 *     entirely — it stayed the same red in both light and dark mode and ignored the
 *     `destructive` token that already existed for this purpose.
 *   - The description was "This action cannot be undone.", which states the consequence but
 *     not the action. It now names what is being deleted.
 *   - The pending spinner lived on the *trigger*, which is unmounted behind the open dialog
 *     while the request is in flight, so the user saw no feedback at all. It is now on the
 *     confirm action.
 */

interface DeletePostDialogProps {
  readonly isDeleting: boolean;
  readonly onConfirm: () => void;
}

export function DeletePostDialog({ isDeleting, onConfirm }: DeletePostDialogProps) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Delete this post"
          className="size-8 text-muted-foreground hover:text-destructive"
        >
          <Trash2Icon className="size-4" aria-hidden />
        </Button>
      </AlertDialogTrigger>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this post?</AlertDialogTitle>
          <AlertDialogDescription>
            The post and its comments will be permanently removed. This can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            disabled={isDeleting}
            aria-busy={isDeleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isDeleting ? "Deleting…" : "Delete post"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
