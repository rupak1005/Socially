/**
 * The result contract for every server action.
 *
 * The original code returned four different failure shapes from one module: `undefined`
 * (unauthenticated), `null` (not found), `[]` (query failed), and
 * `{ success: false, error: string }` (mutation failed). Consumers diverged accordingly —
 * one read `result.success` (which throws on `undefined`), another read `result?.success`
 * and silently did nothing, and `FollowButton` ignored the result entirely and reported
 * success unconditionally, including when the follow had failed.
 *
 * A discriminated union fixes this structurally rather than by convention: `data` is
 * inaccessible until `ok` has been narrowed, so a call site *cannot* read the payload
 * without first handling failure. TypeScript enforces the error path.
 */

/** Machine-readable failure codes. Stable identifiers — safe to branch on in the UI. */
export const ERROR_CODE = {
  UNAUTHENTICATED: "UNAUTHENTICATED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION: "VALIDATION",
  RATE_LIMITED: "RATE_LIMITED",
  CONFLICT: "CONFLICT",
  INTERNAL: "INTERNAL",
} as const;

export type ErrorCode = (typeof ERROR_CODE)[keyof typeof ERROR_CODE];

/** Field-level validation messages, keyed by field name, for inline form errors. */
export type FieldErrors = Readonly<Record<string, readonly string[]>>;

export interface ActionError {
  readonly code: ErrorCode;
  /** Safe to show a user verbatim: never contains a stack trace or driver detail. */
  readonly message: string;
  readonly fieldErrors?: FieldErrors;
}

export type ActionResult<TData> =
  { readonly ok: true; readonly data: TData } | { readonly ok: false; readonly error: ActionError };

export const success = <TData>(data: TData): ActionResult<TData> => ({ ok: true, data });

export const failure = <TData = never>(
  code: ErrorCode,
  message: string,
  fieldErrors?: FieldErrors,
): ActionResult<TData> => ({
  ok: false,
  error: fieldErrors ? { code, message, fieldErrors } : { code, message },
});

/**
 * Error thrown *inside* an action handler to signal an expected, user-facing failure.
 *
 * Throwing rather than returning lets a handler bail out from a nested helper without
 * threading a result type back up by hand; `defineAction` catches it and converts it to
 * a `failure(...)`. Anything that is *not* an `ActionException` is treated as a genuine
 * bug: logged with its stack, and reported to the client as a generic INTERNAL error so
 * that database messages and stack traces never reach the browser.
 */
export class ActionException extends Error {
  readonly code: ErrorCode;
  readonly fieldErrors?: FieldErrors;

  constructor(code: ErrorCode, message: string, fieldErrors?: FieldErrors) {
    super(message);
    this.name = "ActionException";
    this.code = code;
    if (fieldErrors) this.fieldErrors = fieldErrors;
  }
}

/** Convenience constructors for the failures that actually recur. */
export const errors = {
  unauthenticated: () => new ActionException(ERROR_CODE.UNAUTHENTICATED, "You need to sign in."),
  forbidden: (message = "You don't have permission to do that.") =>
    new ActionException(ERROR_CODE.FORBIDDEN, message),
  notFound: (subject = "That") =>
    new ActionException(ERROR_CODE.NOT_FOUND, `${subject} no longer exists.`),
  conflict: (message: string) => new ActionException(ERROR_CODE.CONFLICT, message),
  validation: (message: string, fieldErrors?: FieldErrors) =>
    new ActionException(ERROR_CODE.VALIDATION, message, fieldErrors),
} as const;

/**
 * Narrowing helper for call sites that only need the happy path's value.
 * Returns the fallback on failure instead of throwing, for render paths where a
 * degraded view beats an error boundary (e.g. an empty suggestion list).
 */
export const unwrapOr = <TData>(result: ActionResult<TData>, fallback: TData): TData =>
  result.ok ? result.data : fallback;
