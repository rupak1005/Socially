import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import type { Viewer } from "@/server/auth/viewer";

import { ERROR_CODE, errors } from "./result";

/**
 * The action boundary is the single most security-relevant piece of code in the app, so it is the
 * piece with the most tests.
 *
 * Every exported function in a `"use server"` module is a public HTTP endpoint. The original code
 * treated them as private module functions and shipped, among other things, an unauthenticated
 * endpoint that returned any user's email by id, and an `updateMany` on notifications with no
 * ownership predicate. `defineAction` makes the guard structural — these cases assert that it
 * actually is.
 *
 * `viewer.ts` is mocked because the alternative is a Clerk session and a live database, which
 * would make this an integration test of two third parties rather than a unit test of the guard.
 */
const mocks = vi.hoisted(() => ({
  getViewer: vi.fn<() => Promise<Viewer | null>>(),
  requireViewer: vi.fn<() => Promise<Viewer>>(),
}));

vi.mock("@/server/auth/viewer", () => ({
  getViewer: mocks.getViewer,
  requireViewer: mocks.requireViewer,
}));

const { defineAction } = await import("./define-action");

const VIEWER: Viewer = {
  id: "clx0000000000000000000000",
  clerkId: "user_abc",
  username: "ada",
  name: "Ada Lovelace",
  image: null,
};

const signedIn = () => {
  mocks.getViewer.mockResolvedValue(VIEWER);
  mocks.requireViewer.mockResolvedValue(VIEWER);
};

const signedOut = () => {
  mocks.getViewer.mockResolvedValue(null);
  mocks.requireViewer.mockRejectedValue(errors.unauthenticated());
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("authentication", () => {
  it("rejects an authenticated action before the handler runs", async () => {
    signedOut();
    const handler = vi.fn();

    const action = defineAction({
      name: "test.protected",
      auth: "required",
      input: z.object({}),
      handler,
    });

    const result = await action({});

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe(ERROR_CODE.UNAUTHENTICATED);
    // The important assertion: the handler was never reached, so it cannot have touched data.
    expect(handler).not.toHaveBeenCalled();
  });

  it("provides a non-null viewer to a required-auth handler", async () => {
    signedIn();

    const action = defineAction({
      name: "test.protected",
      auth: "required",
      input: z.object({}),
      handler: ({ ctx }) => Promise.resolve(ctx.viewer.id),
    });

    const result = await action({});
    expect(result).toEqual({ ok: true, data: VIEWER.id });
  });

  it("runs an optional-auth handler for an anonymous viewer", async () => {
    signedOut();

    const action = defineAction({
      name: "test.public",
      auth: "optional",
      input: z.object({}),
      handler: ({ ctx }) => Promise.resolve(ctx.viewer?.id ?? "anonymous"),
    });

    expect(await action({})).toEqual({ ok: true, data: "anonymous" });
  });
});

describe("input validation", () => {
  beforeEach(signedIn);

  it("rejects invalid input before the handler runs", async () => {
    const handler = vi.fn();

    const action = defineAction({
      name: "test.validated",
      auth: "required",
      input: z.object({ count: z.number().int().max(10) }),
      handler,
    });

    const result = await action({ count: 999 });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe(ERROR_CODE.VALIDATION);
    expect(handler).not.toHaveBeenCalled();
  });

  it("rejects a completely wrong argument type", async () => {
    // The action's parameter is `unknown` on purpose: the value arrives over the wire, so the
    // call site's compile-time type is not evidence about it.
    const action = defineAction({
      name: "test.validated",
      auth: "required",
      input: z.object({ name: z.string() }),
      handler: () => Promise.resolve("ok"),
    });

    expect((await action("not an object")).ok).toBe(false);
    expect((await action(undefined)).ok).toBe(false);
    expect((await action(null)).ok).toBe(false);
  });

  it("returns field errors so a form can render them inline", async () => {
    const action = defineAction({
      name: "test.fields",
      auth: "required",
      input: z.object({ email: z.email(), age: z.number() }),
      handler: () => Promise.resolve("ok"),
    });

    const result = await action({ email: "nope", age: "old" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.fieldErrors).toBeDefined();
      expect(Object.keys(result.error.fieldErrors ?? {})).toContain("email");
    }
  });

  it("passes parsed (not raw) input to the handler, including defaults and transforms", async () => {
    const handler = vi.fn(() => Promise.resolve("ok"));

    const action = defineAction({
      name: "test.parsed",
      auth: "required",
      input: z.object({
        name: z.string().trim(),
        limit: z.number().default(15),
      }),
      handler,
    });

    await action({ name: "  ada  " });

    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ input: { name: "ada", limit: 15 } }),
    );
  });
});

describe("error normalisation", () => {
  beforeEach(signedIn);

  it("preserves an expected failure's code and message", async () => {
    const action = defineAction({
      name: "test.expected",
      auth: "required",
      input: z.object({}),
      handler: () => Promise.reject(errors.forbidden("Not your post.")),
    });

    const result = await action({});

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe(ERROR_CODE.FORBIDDEN);
      expect(result.error.message).toBe("Not your post.");
    }
  });

  /**
   * This is a security boundary, not just ergonomics: Prisma errors embed table names, column
   * names and sometimes parameter values, and a raw `Error` may carry a stack. None of it should
   * reach a browser.
   */
  it("does not leak an unexpected error's message to the client", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const secret = "connect ECONNREFUSED 10.0.0.5:5432 user=admin password=hunter2";

    const action = defineAction({
      name: "test.unexpected",
      auth: "required",
      input: z.object({}),
      handler: () => Promise.reject(new Error(secret)),
    });

    const result = await action({});

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe(ERROR_CODE.INTERNAL);
      expect(result.error.message).not.toContain("password");
      expect(result.error.message).not.toContain("10.0.0.5");
    }
    // It must still be logged server-side — swallowing it silently is how the original lost
    // every failure into a `catch { return [] }`.
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("never throws out of an action, so a caller always gets a result to narrow", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const action = defineAction({
      name: "test.throws",
      auth: "required",
      input: z.object({}),
      // A non-Error throw, which is easy to produce accidentally from a rejected promise.
      handler: () => Promise.reject("a bare string"),
    });

    await expect(action({})).resolves.toMatchObject({ ok: false });
    consoleError.mockRestore();
  });
});

describe("result contract", () => {
  beforeEach(signedIn);

  it("makes the payload unreachable until failure is handled", async () => {
    const action = defineAction({
      name: "test.contract",
      auth: "required",
      input: z.object({}),
      handler: () => Promise.resolve({ value: 42 }),
    });

    const result = await action({});

    // @ts-expect-error — `data` is not accessible on the union until `ok` is narrowed. This
    // assertion is the whole point of the discriminated union: forgetting the error path is a
    // compile error rather than a runtime surprise.
    expect(result.data).toBeDefined();

    if (result.ok) expect(result.data.value).toBe(42);
  });
});
