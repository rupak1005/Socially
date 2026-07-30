import { toast } from "sonner";

import { ERROR_CODE, type ActionError } from "@/server/action/result";

/**
 * Notification helpers.
 *
 * Centralised so that failure messaging is consistent, and — more importantly — so that
 * *ignoring* a failure requires deleting a line rather than forgetting to add one. The
 * original code reported success unconditionally in `FollowButton` (including when the
 * follow had failed) and silently swallowed failures in `ExploreUserItem`.
 *
 * On the choice of library: `sonner` replaced `react-hot-toast`. `react-hot-toast` renders
 * toasts without an `aria-live` region, so a screen-reader user gets no announcement at
 * all — for an app where every mutation's only feedback is a toast, that means the entire
 * feedback channel is inaudible. `sonner` ships a live region, `F6` focus traversal and
 * proper `prefers-reduced-motion` handling, and is the current shadcn/ui default.
 */

/**
 * Failures the user caused and can fix get their specific message; failures they cannot
 * act on get a generic one, because "P2002: Unique constraint failed" helps nobody.
 * Auth failures are phrased as an instruction rather than an error.
 */
const messageFor = (error: ActionError): string => {
  switch (error.code) {
    case ERROR_CODE.UNAUTHENTICATED:
      return "Sign in to continue.";
    case ERROR_CODE.FORBIDDEN:
    case ERROR_CODE.NOT_FOUND:
    case ERROR_CODE.VALIDATION:
    case ERROR_CODE.CONFLICT:
    case ERROR_CODE.RATE_LIMITED:
      return error.message;
    case ERROR_CODE.INTERNAL:
      return "Something went wrong. Please try again.";
  }
};

export const notifyError = (error: ActionError): void => {
  toast.error(messageFor(error));
};

export const notifySuccess = (message: string): void => {
  toast.success(message);
};

/**
 * For failures where the user's work would otherwise be lost — a post that failed to
 * send, say. An error toast with no recovery path just tells someone their text is gone.
 */
export const notifyErrorWithRetry = (error: ActionError, retry: () => void): void => {
  toast.error(messageFor(error), { action: { label: "Retry", onClick: retry } });
};
