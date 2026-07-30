import { z } from "zod";

import { entityId } from "@/lib/schema";
import { toSafeExternalUrl } from "@/lib/url";

/**
 * Input schemas for the users domain.
 *
 * `updateProfile` previously read four fields straight off a `FormData` with
 * `formData.get("name") as string` and wrote them to the database unchecked. That cast is
 * a lie in two directions: `get()` returns `null` for an absent field (so a missing input
 * wrote `null` over existing data), and it returns `File` for a file input (so the value
 * is not necessarily a string at all). Nothing bounded the length, and `website` went
 * straight into an `href`.
 */

/** Long enough for a real name including diacritics and a patronymic. */
export const NAME_MAX_LENGTH = 60;
/** Two lines at feed width. Twitter uses 160; the sidebar column is narrower than that. */
export const BIO_MAX_LENGTH = 160;
export const LOCATION_MAX_LENGTH = 60;
export const WEBSITE_MAX_LENGTH = 200;

/**
 * A user-supplied website.
 *
 * Delegates to `toSafeExternalUrl`, which is also what the read path uses. That shared
 * implementation is the point: an earlier version of this schema did its own scheme detection with
 * `/^https?:\/\//` and prepended `https://` to anything else — so `file:///etc/passwd` became
 * `https://file:///etc/passwd`, which *is* a valid https URL pointing at a host called "file".
 * A unit test caught it. Two validators with slightly different ideas of what a URL is will
 * always drift; one implementation used by both sides cannot.
 *
 * The security-relevant behaviour is rejecting non-http(s) schemes — `javascript:`, `data:`,
 * `vbscript:` — which are what turn a stored profile field into script execution once rendered
 * as `<a href>`. The read path re-validates independently because rows written before this
 * schema existed are still in the table.
 *
 * Output is canonical (`example.com` → `https://example.com/`), so the stored value is
 * unambiguous and comparisons between two spellings of the same address agree.
 */
const websiteUrl = z
  .string()
  .trim()
  .max(WEBSITE_MAX_LENGTH)
  .transform((value, ctx) => {
    if (value.length === 0) return null;

    const safe = toSafeExternalUrl(value);
    if (!safe) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid web address, e.g. example.com",
      });
      return z.NEVER;
    }

    return safe;
  });

/**
 * Optional free-text profile field.
 *
 * Empty string and `null` both mean "cleared", and both must normalise to `null` — storing
 * `""` produces an element that renders as a blank line rather than being absent, which is
 * why the original profile showed an empty gap where a bio would be.
 */
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .nullish()
    .transform((value) => (value == null || value.length === 0 ? null : value));

export const updateProfileInput = z.object({
  name: optionalText(NAME_MAX_LENGTH, "Name"),
  bio: optionalText(BIO_MAX_LENGTH, "Bio"),
  location: optionalText(LOCATION_MAX_LENGTH, "Location"),
  // `.nullish()` so an omitted field means "cleared" rather than being a validation error;
  // `websiteUrl` already normalises an empty string to `null`.
  website: websiteUrl.nullish().transform((value) => value ?? null),
});

export type UpdateProfileInput = z.infer<typeof updateProfileInput>;

export const userIdInput = z.object({ userId: entityId });
export type UserIdInput = z.infer<typeof userIdInput>;

/**
 * Username as it appears in a route segment.
 *
 * Validating the shape before querying means a malformed URL costs a validation failure
 * rather than a database round trip, and it documents the format the app guarantees when
 * it allocates usernames (see `server/auth/viewer.ts`).
 */
export const usernameInput = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-z0-9_]+$/i, "Usernames contain letters, numbers and underscores only."),
});

/**
 * Directory search term.
 *
 * Bounded because it becomes a `contains` predicate: an unbounded string is an unbounded
 * `LIKE '%...%'` scan, which is a cheap way to make the database do expensive work.
 */
export const SEARCH_MAX_LENGTH = 40;

export const searchInput = z.object({
  query: z.string().trim().max(SEARCH_MAX_LENGTH).default(""),
});
