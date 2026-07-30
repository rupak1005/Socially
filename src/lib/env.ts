import { z } from "zod";

/**
 * Client-safe environment.
 *
 * Only `NEXT_PUBLIC_*` variables belong here — this module is importable from client
 * components, so anything it reads ends up in the browser bundle. Server-only secrets
 * live in `src/server/env.ts`, which is marked `server-only` and will fail the build
 * if a client component ever imports it. That split is the enforcement mechanism:
 * leaking `CLERK_SECRET_KEY` to the client becomes a build error, not a code review catch.
 *
 * Each variable is referenced as a literal member expression (`process.env.NEXT_PUBLIC_X`)
 * because Next inlines those at build time; a computed lookup would resolve to
 * `undefined` in the browser.
 */
const clientEnvSchema = z.object({
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z
    .string()
    .min(1, "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is required — see .env.example"),
  NEXT_PUBLIC_APP_URL: z.url().optional(),
});

const parsed = clientEnvSchema.safeParse({
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
});

if (!parsed.success) {
  // Fail at boot with the field names, rather than at first use with a null reference.
  throw new Error(
    `Invalid public environment variables:\n${z.prettifyError(parsed.error)}\n\nCopy .env.example to .env.local and fill it in.`,
  );
}

export const clientEnv: Readonly<z.infer<typeof clientEnvSchema>> = Object.freeze(parsed.data);

/**
 * Canonical absolute origin, used for `metadataBase` and OG/canonical URLs.
 *
 * Precedence is explicit-config → platform-provided → localhost, so a Vercel preview
 * deployment gets correct absolute URLs with no configuration while a custom domain
 * can override it.
 */
export const getAppUrl = (): string => {
  if (clientEnv.NEXT_PUBLIC_APP_URL) return clientEnv.NEXT_PUBLIC_APP_URL;

  const vercelUrl = process.env.NEXT_PUBLIC_VERCEL_URL;
  if (vercelUrl) return `https://${vercelUrl}`;

  return "http://localhost:3000";
};
