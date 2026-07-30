import { describe, expect, it } from "vitest";

import { BIO_MAX_LENGTH, NAME_MAX_LENGTH, updateProfileInput } from "./user.schema";

/**
 * The write-side half of the stored-`href` vulnerability. `lib/url.test.ts` covers the read side;
 * both layers exist because rows written before this schema are still in the database, so
 * validating only on write would leave the app trusting its own history.
 */
describe("updateProfileInput — website", () => {
  it.each([
    ["javascript:alert(1)"],
    ["JAVASCRIPT:alert(1)"],
    ["data:text/html,<script>alert(1)</script>"],
    ["vbscript:msgbox(1)"],
    ["file:///etc/passwd"],
  ])("rejects %s", (website) => {
    expect(updateProfileInput.safeParse({ website }).success).toBe(false);
  });

  it("rejects a bare hostname that would otherwise be mangled into a valid URL", () => {
    // Regression guard. An earlier version prepended `https://` to anything without an
    // `http(s)://` prefix, so `file:///etc/passwd` became `https://file:///etc/passwd` — a valid
    // https URL pointing at a host named "file". Sharing `toSafeExternalUrl` with the read path
    // fixed it.
    expect(updateProfileInput.safeParse({ website: "ftp://example.com" }).success).toBe(false);
  });

  it("normalises a bare hostname to a canonical https URL", () => {
    expect(updateProfileInput.parse({ website: "example.com" }).website).toBe(
      "https://example.com/",
    );
  });

  it("keeps an explicit scheme, canonicalised", () => {
    expect(updateProfileInput.parse({ website: "http://example.com" }).website).toBe(
      "http://example.com/",
    );
    expect(updateProfileInput.parse({ website: "https://example.com/about" }).website).toBe(
      "https://example.com/about",
    );
  });

  it("treats empty input as cleared, not as an invalid URL", () => {
    expect(updateProfileInput.parse({ website: "" }).website).toBeNull();
    expect(updateProfileInput.parse({}).website).toBeNull();
  });
});

describe("updateProfileInput — text fields", () => {
  it("normalises empty and whitespace-only values to null", () => {
    // Storing `""` renders as a blank line in the profile rather than being absent, which is the
    // gap the original showed under every bio-less user.
    const result = updateProfileInput.parse({ name: "  ", bio: "", location: null });
    expect(result.name).toBeNull();
    expect(result.bio).toBeNull();
    expect(result.location).toBeNull();
  });

  it("trims surrounding whitespace", () => {
    expect(updateProfileInput.parse({ name: "  Ada Lovelace  " }).name).toBe("Ada Lovelace");
  });

  it("rejects over-length values", () => {
    expect(updateProfileInput.safeParse({ name: "x".repeat(NAME_MAX_LENGTH + 1) }).success).toBe(
      false,
    );
    expect(updateProfileInput.safeParse({ bio: "x".repeat(BIO_MAX_LENGTH + 1) }).success).toBe(
      false,
    );
  });

  it("accepts values exactly at the limit", () => {
    expect(updateProfileInput.safeParse({ name: "x".repeat(NAME_MAX_LENGTH) }).success).toBe(true);
  });

  it("reports the offending field, so a form can show the error inline", () => {
    const result = updateProfileInput.safeParse({ bio: "x".repeat(BIO_MAX_LENGTH + 1) });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["bio"]);
    }
  });
});
