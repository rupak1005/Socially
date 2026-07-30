import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

/**
 * Test configuration.
 *
 * `tsconfigPaths` so tests resolve `@/…` exactly as the app does — without it, every test would
 * need relative imports and would stop matching the code it covers.
 *
 * `env` matters more than it looks: `src/server/env.ts` validates and throws at module load, so
 * any test that transitively imports server code needs these present. Supplying obviously-fake
 * values here also proves the validation is doing its job rather than being bypassed in tests.
 */
export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  resolve: {
    alias: {
      // `server-only` throws on import outside an RSC environment, which is the behaviour we want
      // in the build but which blocks unit testing the server layer. See src/test/server-only.ts.
      //
      // `fileURLToPath`, not `URL.pathname`: `pathname` is percent-encoded, so any space in the
      // project path (this one has one) resolves to a directory that does not exist.
      "server-only": fileURLToPath(new URL("./src/test/server-only.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    env: {
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://test:test@localhost:5432/test",
      CLERK_SECRET_KEY: "sk_test_unit",
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_unit",
      UPLOADTHING_TOKEN: "ut_test_unit",
    },
    coverage: {
      provider: "v8",
      // Report on the layers where a bug is silent and expensive: validation, the action
      // boundary, domain mapping and pure helpers. Components are covered by the build and by
      // manual review; chasing coverage through JSX produces brittle tests, not confidence.
      include: ["src/lib/**/*.ts", "src/server/**/*.ts", "src/features/*/model/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/server/env.ts", "src/server/db/client.ts"],
    },
  },
});
