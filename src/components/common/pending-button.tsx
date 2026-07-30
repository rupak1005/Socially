"use client";

import { Loader2Icon } from "lucide-react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Button with a pending state.
 *
 * Every mutation in the app had its own copy of
 * `{isPending ? <><Loader2Icon className="animate-spin" /> Posting...</> : <>...</>}`, and
 * they disagreed: some swapped the label, some only swapped the icon, one changed neither
 * and merely disabled itself, which reads as an unresponsive button.
 *
 * Two accessibility details this gets right that the inline versions did not:
 *   - `aria-busy` tells assistive tech the control is working. `disabled` alone says
 *     "unavailable", which is a different and misleading message.
 *   - The label is preserved and the spinner *replaces the icon slot*, so the button's
 *     width does not change mid-interaction. A button that resizes while you are
 *     clicking it can move out from under the pointer.
 */

interface PendingButtonProps extends ButtonProps {
  readonly isPending: boolean;
  /** Announced to screen readers while pending; defaults to a generic phrase. */
  readonly pendingLabel?: string;
}

export function PendingButton({
  isPending,
  pendingLabel = "Working…",
  disabled,
  children,
  className,
  ...props
}: PendingButtonProps) {
  return (
    <Button
      {...props}
      disabled={disabled ?? isPending}
      aria-busy={isPending}
      className={cn("relative", className)}
    >
      {isPending ? (
        <>
          <Loader2Icon className="size-4 animate-spin" aria-hidden />
          <span className="sr-only">{pendingLabel}</span>
        </>
      ) : null}
      {children}
    </Button>
  );
}
