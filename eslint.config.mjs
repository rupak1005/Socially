import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { FlatCompat } from "@eslint/eslintrc";
import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import prettier from "eslint-config-prettier";
import tseslint from "typescript-eslint";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

/** Every file we author. Third-party and generated output is excluded via `ignores` below. */
const SOURCE = ["src/**/*.{ts,tsx}"];

/**
 * Feature slices, used to generate the cross-slice import boundary.
 * Adding a slice means adding it here; forgetting to means the boundary is not enforced for it,
 * so this list is the one thing that has to be kept in sync.
 */
const FEATURES = ["posts", "users", "notifications"];

/**
 * `eslint-config-next` is still an eslintrc-format config, so it comes through `FlatCompat`.
 * It must be scoped to `files` explicitly: the configs it returns carry no `files` key, which in
 * flat config means "every file", and it sets its own parser — which would then be applied to
 * this config file and to `.mjs` sources, breaking the type-aware rules that require
 * `@typescript-eslint/parser`.
 */
const nextConfigs = compat.extends("next/core-web-vitals").map((config) => ({
  ...config,
  files: SOURCE,
}));

/**
 * Flat config (ESLint 9).
 *
 * Four layers, narrowest last:
 *   1. `typescript-eslint` type-checked rules — the bug classes the compiler cannot catch,
 *      chiefly unawaited promises, which is the most likely defect in a codebase where every
 *      data access is an async server action.
 *   2. `eslint-config-next` — Core Web Vitals rules (`no-img-element`, `no-sync-scripts`).
 *      `no-img-element` alone would have caught the three raw `<img>` tags this app shipped.
 *   3. Architectural boundaries — enforced as lint errors so layering survives contact with
 *      future contributors rather than living only in a document.
 *   4. `eslint-config-prettier` last, so formatting rules never fight the formatter.
 */
export default tseslint.config(
  {
    ignores: [".next/**", "node_modules/**", "coverage/**", "next-env.d.ts", "*.tsbuildinfo"],
  },

  /**
   * Registers the Next plugin unscoped, with no rules and no parser.
   *
   * `next build` detects the plugin by resolving the config for a probe path and looking for
   * `@next/next` in `plugins`. Because the rule-bearing config below is scoped with `files`, that
   * probe misses it and the build prints "The Next.js plugin was not detected" — a false
   * negative: the rules do run (verified against a raw `<img>`, which reports
   * `@next/next/no-img-element`). This declaration makes the detection agree with reality without
   * reintroducing the global parser override that the `files` scoping exists to prevent.
   */
  { plugins: { "@next/next": nextPlugin } },

  // ── Base ────────────────────────────────────────────────────────────────────
  { files: SOURCE, extends: [js.configs.recommended] },
  { files: SOURCE, extends: tseslint.configs.strictTypeChecked },
  { files: SOURCE, extends: tseslint.configs.stylisticTypeChecked },
  ...nextConfigs,

  {
    files: SOURCE,
    languageOptions: {
      // `projectService` is the current (and faster) way to enable type-aware linting; it
      // replaces the older `project: "./tsconfig.json"`.
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // Unhandled promises in server actions fail silently and lose data. Always an error.
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": [
        "error",
        // React event handlers are typed `() => void`; passing an async handler is idiomatic.
        { checksVoidReturn: { attributes: false } },
      ],

      // `any` defeats the point of the action boundary's inferred types.
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],

      // Too noisy against Prisma's generated types and React's prop spreading to be worth it.
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/restrict-template-expressions": [
        "error",
        { allowNumber: true, allowBoolean: false, allowNullish: false },
      ],

      // React state setters return `void`, so `onChange={(e) => setValue(e.target.value)}` trips
      // this rule on essentially every controlled input. Its real target — returning a void
      // expression from a function whose value is used — is still caught outside arrow shorthand.
      "@typescript-eslint/no-confusing-void-expression": ["error", { ignoreArrowShorthand: true }],

      "no-console": ["error", { allow: ["warn", "error"] }],
      eqeqeq: ["error", "smart"],
      "prefer-const": "error",
      "object-shorthand": "error",
    },
  },

  // ── Architectural boundary: cross-slice imports ─────────────────────────────
  // A slice may depend on `server/`, `components/` and `lib/`, and freely on its own internals,
  // but it must reach a *sibling* slice only through that sibling's public entry point
  // (`@/features/<name>`). Generated per feature rather than written as one blanket pattern: a
  // single `@/features/*/api/*` group would also forbid a slice from importing its own
  // internals, which is the point of having them.
  ...FEATURES.map((feature) => ({
    files: [`src/features/${feature}/**/*.{ts,tsx}`],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: FEATURES.filter((other) => other !== feature).map((other) => ({
            group: [`@/features/${other}/*`, `@/features/${other}/*/*`],
            message: `Import the "${other}" feature through its public entry point (@/features/${other}), not its internals.`,
          })),
        },
      ],
    },
  })),

  // ── Architectural boundary: database access ─────────────────────────────────
  // Only repositories talk to the database. A component or route reaching for the Prisma client
  // or a raw selector bypasses the layer that owns query shape and authorisation predicates.
  // (`server/db/pagination` is deliberately not restricted — it is a pure module with no
  // database dependency, and components legitimately import its `Page` type.)
  {
    files: [
      "src/features/*/components/**/*.{ts,tsx}",
      "src/features/*/hooks/**/*.{ts,tsx}",
      "src/components/**/*.{ts,tsx}",
      "src/app/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/server/db/client",
              message: "Reach the database through a feature repository, not directly.",
            },
            {
              name: "@/server/db/selectors",
              message: "Prisma selectors belong to repositories; components consume domain types.",
            },
          ],
        },
      ],
    },
  },

  // ── The `ui/` layer stays generic ───────────────────────────────────────────
  // shadcn/ui primitives are vendored, not authored here. Hold them to the compiler's bar but
  // not to our stricter stylistic rules, so `npx shadcn add` remains a clean diff. They must
  // also never reach into features or server code — that is what keeps them reusable.
  {
    files: ["src/components/ui/**/*.tsx"],
    rules: {
      "@typescript-eslint/no-empty-object-type": "off",
      "@typescript-eslint/consistent-type-definitions": "off",
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/features/*", "@/server/*"],
              message: "ui/ primitives must stay generic and presentational.",
            },
          ],
        },
      ],
    },
  },

  // ── Tests ───────────────────────────────────────────────────────────────────
  // Tests legitimately construct the malformed values that production code must never produce —
  // a bare-string promise rejection, for instance, is exactly what the action boundary has to
  // survive, so asserting on it means writing it.
  {
    files: ["src/**/*.test.{ts,tsx}", "src/test/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/unbound-method": "off",
      "@typescript-eslint/prefer-promise-reject-errors": "off",
      "no-console": "off",
    },
  },

  prettier,
);
