import "server-only";

import { z } from "zod";

/**
 * Server-only environment.
 *
 * The `server-only` import is load-bearing: if any client component imports this module,
 * the build fails with an explicit error instead of silently inlining `CLERK_SECRET_KEY`
 * into the client bundle. Client-safe variables live in `src/lib/env.ts`.
 *
 * Validation runs once at module load. That is intentional — a deployment with a missing
 * `DATABASE_URL` should fail immediately and loudly on the first request rather than
 * degrade into "Error fetching posts" logs that look like a database outage.
 */
const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  CLERK_SECRET_KEY: z.string().min(1, "CLERK_SECRET_KEY is required"),
  UPLOADTHING_TOKEN: z.string().min(1, "UPLOADTHING_TOKEN is required"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export type ServerEnv = Readonly<z.infer<typeof serverEnvSchema>>;

const parseServerEnv = (): ServerEnv => {
  const result = serverEnvSchema.safeParse(process.env);

  if (!result.success) {
    throw new Error(
      `Invalid server environment variables:\n${z.prettifyError(result.error)}\n\nCopy .env.example to .env.local and fill it in.`,
    );
  }

  return Object.freeze(result.data);
};

export const serverEnv: ServerEnv = parseServerEnv();

export const isProduction = serverEnv.NODE_ENV === "production";
export const isTest = serverEnv.NODE_ENV === "test";
