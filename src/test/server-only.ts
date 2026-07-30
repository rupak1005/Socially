/**
 * Test-time stub for the `server-only` package.
 *
 * `server-only` throws on import unless it is being evaluated in a React Server Component
 * environment. That guard is exactly what we want in the app — it is what caught a client
 * component reaching into server code during the first production build — but it also means
 * Vitest cannot import any module that declares it.
 *
 * Aliasing it to this empty module in `vitest.config.ts` keeps the real guard active for the
 * Next build (the only place it can actually protect anything) while letting the server layer be
 * unit tested. The alternative — dropping `server-only` from those modules — would trade a real
 * build-time safety net for test convenience.
 */
export {};
