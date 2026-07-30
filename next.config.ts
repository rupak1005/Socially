import type { NextConfig } from "next";

/**
 * Response headers applied to every route.
 *
 * Deliberately excluded: `Content-Security-Policy`. A correct CSP for this stack needs
 * per-request nonces plumbed through middleware (Next's bootstrap and `next-themes`'
 * anti-flash script are both inline) plus Clerk's frame/connect allowlist. A CSP that
 * is wrong fails closed and white-screens production, so it belongs in its own change
 * with browser verification — not bundled in here. See docs/ARCHITECTURE.md.
 */
const securityHeaders = [
  // Block MIME sniffing; an uploaded file served with the wrong type can't become script.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // No clickjacking: nothing in this app is designed to be embedded.
  { key: "X-Frame-Options", value: "DENY" },
  // Send the origin (not the path) cross-site, so profile URLs don't leak in referrers.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Drop ambient capability access the app never uses.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
] as const;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Don't advertise the framework version; it's free reconnaissance for an attacker.
  poweredByHeader: false,

  /**
   * Avatars and post images are user-supplied but not arbitrary: they can only originate
   * from UploadThing (our uploads) or Clerk (identity-provider avatars). Enumerating those
   * hosts is what makes `next/image` usable here — without it, `next/image` refuses the URL,
   * which is why the original code fell back to raw `<img>` and lost optimisation, lazy
   * loading and CLS protection. It also stops the DB becoming a redirector to any host.
   */
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "utfs.io", pathname: "/f/**" },
      { protocol: "https", hostname: "*.ufs.sh", pathname: "/f/**" },
      { protocol: "https", hostname: "img.clerk.com" },
    ],
    // Only the widths the layout actually requests, so we don't cache variants nobody asks for.
    imageSizes: [32, 40, 48, 64, 80, 96],
    deviceSizes: [640, 828, 1080, 1200],
  },

  headers: () => Promise.resolve([{ source: "/:path*", headers: [...securityHeaders] }]),

  // Surface type and lint failures in CI rather than shipping a broken build.
  typescript: { ignoreBuildErrors: false },
  eslint: { ignoreDuringBuilds: false },
};

export default nextConfig;
