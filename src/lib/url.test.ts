import { describe, expect, it } from "vitest";

import { formatUrlForDisplay, toSafeExternalUrl } from "./url";

/**
 * These cases are the read-side half of a real vulnerability.
 *
 * The original profile sidebar rendered `<a href={`${user.website}`} target="_blank">` with no
 * protocol check, so a stored `javascript:` URL executed on click. React escapes text but does
 * not sanitise URL attributes, which is the part that is easy to get wrong.
 *
 * The payload list below is the point of the suite: each entry is a scheme that has been used to
 * smuggle script through an `href`, including the whitespace- and case-obfuscated variants that
 * a naive `startsWith("javascript:")` check misses.
 */
describe("toSafeExternalUrl", () => {
  it.each([
    ["javascript:alert(1)"],
    ["JavaScript:alert(1)"],
    ["  javascript:alert(1)  "],
    ["data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=="],
    ["vbscript:msgbox(1)"],
    ["file:///etc/passwd"],
  ])("rejects %s", (payload) => {
    expect(toSafeExternalUrl(payload)).toBeNull();
  });

  it.each([[null], [undefined], [""], ["   "]])("returns null for empty input %s", (value) => {
    expect(toSafeExternalUrl(value)).toBeNull();
  });

  it("accepts http and https", () => {
    expect(toSafeExternalUrl("https://example.com")).toBe("https://example.com/");
    expect(toSafeExternalUrl("http://example.com")).toBe("http://example.com/");
  });

  it("upgrades a bare hostname to https, because that is what a user typing it means", () => {
    expect(toSafeExternalUrl("example.com")).toBe("https://example.com/");
    expect(toSafeExternalUrl("www.example.com/about")).toBe("https://www.example.com/about");
  });

  it("does not treat a bare hostname containing a colon as a custom scheme", () => {
    // `example.com:8080/x` must not be read as the `example.com:` protocol.
    expect(toSafeExternalUrl("example.com:8080/x")).toBeNull();
  });

  it("rejects a scheme with no host", () => {
    expect(toSafeExternalUrl("https://")).toBeNull();
  });

  it("preserves the path, query and port", () => {
    expect(toSafeExternalUrl("https://example.com:8443/a/b?c=1")).toBe(
      "https://example.com:8443/a/b?c=1",
    );
  });
});

describe("formatUrlForDisplay", () => {
  it("drops the scheme and any trailing slash", () => {
    expect(formatUrlForDisplay("https://example.com/")).toBe("example.com");
    expect(formatUrlForDisplay("https://example.com/about/")).toBe("example.com/about");
  });

  it("keeps the host visible so users can see where a link goes", () => {
    expect(formatUrlForDisplay("https://sub.example.com/x")).toContain("sub.example.com");
  });

  it("keeps the query string, which can change the destination", () => {
    expect(formatUrlForDisplay("https://example.com/s?q=1")).toBe("example.com/s?q=1");
  });

  it("returns unsafe input unchanged rather than rendering it as a link target", () => {
    // The caller is responsible for not linking it; this only formats.
    expect(formatUrlForDisplay("javascript:alert(1)")).toBe("javascript:alert(1)");
  });
});
