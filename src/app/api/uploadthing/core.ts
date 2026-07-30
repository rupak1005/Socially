import { createUploadthing, type FileRouter } from "uploadthing/next";
// `UploadThingError` is exported from `uploadthing/server`, not `uploadthing/next`.
import { UploadThingError } from "uploadthing/server";

import { requireViewer } from "@/server/auth/viewer";

const f = createUploadthing();

/**
 * Upload routes.
 *
 * Changes from the original:
 *
 *   - The middleware called Clerk's `auth()` and returned `{ userId }` — the *Clerk* id. The
 *     upload is now tied to our own user id via `requireViewer()`, which is the identifier
 *     every other authorisation check in the app uses. Returning a Clerk id here meant the
 *     upload's owner was expressed in a different namespace from the post's author.
 *   - `throw new Error("Unauthorized")` became `UploadThingError`. UploadThing serialises its
 *     own error type into a client-readable message; a plain `Error` is reported to the browser
 *     as a generic failure, so the user saw "upload failed" with no reason.
 *   - `onUploadComplete` was wrapped in a `try/catch` that logged and rethrew — a no-op that
 *     only obscured the stack.
 *
 * Note that `onUploadComplete` deliberately does not write to the database. The URL is returned
 * to the client, which submits it with the post, and `createPostInput` re-validates that it is
 * an UploadThing URL before persisting it. Creating a row here instead would leave orphaned
 * images whenever a user uploads and then abandons the composer.
 */
export const ourFileRouter = {
  postImage: f({
    image: {
      maxFileSize: "4MB",
      maxFileCount: 1,
    },
  })
    .middleware(async () => {
      try {
        const viewer = await requireViewer();
        return { userId: viewer.id };
      } catch {
        // UploadThing requires *its* error type here: it serialises `UploadThingError` into a
        // message the client SDK can surface, whereas a plain `Error` is reported to the browser
        // as a generic failure with no reason. The class extends effect's `Micro.Error` rather
        // than the native `Error`, which is why the lint rule cannot verify it.
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- see above.
        throw new UploadThingError("You need to be signed in to upload an image.");
      }
    })
    // `ufsUrl` replaces the deprecated `file.url` in UploadThing v7; `url` still works but is
    // scheduled for removal and returns the legacy host rather than the app-scoped one.
    .onUploadComplete(({ file }) => ({ url: file.ufsUrl })),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
