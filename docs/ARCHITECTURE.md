# Architecture

Why the code is shaped the way it is. Read this before making a structural change.

---

## 1. The central problem: server actions are public endpoints

Every exported `async` function in a `"use server"` module is a **publicly reachable HTTP
endpoint**. It looks like a module function, so it is easy to treat it as one — and that is the
single most consequential mistake available in this stack.

An earlier iteration of this codebase made it four times:

- `getUserByClerkId(clerkId)` took a caller-supplied id and returned the full `User` row,
  `email` included, with no authentication. It existed so the navbar could learn the signed-in
  user's own username.
- `markNotificationsAsRead(ids)` ran `updateMany` with no `auth()` call and no ownership
  predicate, so any caller could mark anyone's notifications read.
- `createPost(content, image)` accepted unbounded text and an arbitrary URL string, persisted
  it, and later rendered it as an image source.
- No mutation had a rate limit.

A convention ("remember to check auth") cannot prevent this, because the bug _is_ a forgotten
convention and there is no way to grep for "actions missing a guard".

### The boundary

[`src/server/action/define-action.ts`](../src/server/action/define-action.ts). An action cannot
be declared without stating its auth posture and its input schema:

```ts
export const deletePost = defineAction({
  name: "posts.delete",
  auth: "required", // ← not optional to omit
  input: postIdInput, // ← not optional to omit
  rateLimit: "write",
  handler: async ({ input, ctx }) => {
    /* ctx.viewer.id is non-nullable here */
  },
});
```

Execution order is fixed: **rate limit → authenticate → validate → handler → normalise errors.**

Two properties make the guard structural rather than conventional:

1. `ActionContext<"required">["viewer"]` is `Viewer`, while `ActionContext<"optional">["viewer"]`
   is `Viewer | null`. The _type system_ enforces the auth check — an optional-auth handler
   cannot read `ctx.viewer.id` without narrowing.
2. The generated action takes `unknown`. The argument arrives over the wire, so the call site's
   compile-time type is not evidence about the runtime value. Validation is the only evidence.

### The result contract

[`src/server/action/result.ts`](../src/server/action/result.ts) defines one shape:

```ts
type ActionResult<T> = { ok: true; data: T } | { ok: false; error: ActionError };
```

`data` is inaccessible until `ok` is narrowed, so a call site **cannot** read the payload
without handling failure. This replaced four different failure shapes returned from one module
(`undefined`, `null`, `[]`, `{ success: false }`), which had produced three different and all
wrong error behaviours across three components — including a follow button that reported
success unconditionally.

Unexpected throws are logged server-side with full detail and returned as a generic `INTERNAL`
error. This is a security boundary: Prisma errors embed table names, column names and sometimes
parameter values.

### Alternative considered

[`next-safe-action`](https://next-safe-action.dev) does this and more. It is the right choice
for a larger team. Rejected here because ~90 lines covers 11 mutations without adding a
dependency whose abstractions would become the thing under review, and because the inference is
precise enough that call sites need no client runtime — just `await` and a narrow.

---

## 2. Layering

```
route (app/)                     composition, metadata, Suspense boundaries
   ↓
action (features/*/api/*.actions.ts)   auth · validation · cache invalidation
   ↓
repository (features/*/api/*.repository.ts)   queries · mapping to domain types
   ↓
db (server/db/)                  Prisma client · shared selectors
```

Each layer does exactly one job, and the layer above never does the layer below's.

**Repositories do not catch errors.** The previous code wrapped every query in
`try { … } catch { return [] }`, which turned a database outage into an app that looked healthy
and displayed nothing. A failed query now throws and reaches an error boundary.

**Authorisation is a query predicate where possible**, not a subsequent `if`:

```ts
db.post.deleteMany({ where: { id: postId, authorId } });
```

This cannot delete another user's row even if a guard above it is removed. The original check
happened to be safe only by accident — it compared `post.authorId !== userId` where `userId`
could be `null`, and `x !== null` is true for every real id.

### The domain model, and why it exists

Previously `PostCard` typed its own props as
`Awaited<ReturnType<typeof getPosts>>[number]` — the Prisma query shape _was_ the UI's
interface. Changing a `select` silently changed every consumer.

[`features/posts/model/post.ts`](../src/features/posts/model/post.ts) is now the contract, and
two of its fields are the fix for a real bug:

- `viewerHasLiked` — previously derived on the client from a full `likes[]` array, i.e. every
  like on every post was transferred to answer one yes/no question.
- `viewerIsAuthor` — previously `dbUserId === post.author.id`, compared against a prop each
  caller passed by hand. The profile page passed the **profile owner's** id, so on anyone
  else's profile every post looked like yours: the delete button rendered on posts you did not
  own. Resolving it on the server removes the class of bug — there is no id left to get wrong.

Mappers use structural row types rather than importing Prisma's generated payload types, so the
model layer is importable from client components and testable without a database, while the
compiler still verifies the row satisfies the shape at the repository call site.

### Two read paths, deliberately

Actions are the **client** boundary. React Server Components use a direct path
(`getFeedPage`, `getProfile`, …) that skips the rate limit, the `unknown` input and the result
envelope — an RSC is already inside an authenticated server render, and forcing it through the
envelope would mean every page narrowed `ok` before it could render. Both paths funnel into the
same repository, so there is one query implementation.

---

## 3. Identity

[`server/auth/viewer.ts`](../src/server/auth/viewer.ts). `getViewer()` is wrapped in React's
`cache()`, so it is memoised per request. This is measurable: one page render previously
performed four independent lookups of the same user, because `syncUser()`,
`getUserByClerkId()`, `getDbUserId()` and `getUserStats()` each resolved it themselves.

`Viewer` is narrow on purpose — no `email` — because every field exposed is a field that can
accidentally reach a client component.

The client tree receives the viewer once, from the server, via
[`ViewerProvider`](../src/components/providers/viewer-provider.tsx). That is what allowed the
`getUserByClerkId` endpoint to be **deleted rather than guarded**: no client component needs to
ask the server "who am I?" any more. It also removed two `useEffect` fetch waterfalls and fixed
a profile link that pointed at `/profile` — a route that does not exist — until its round trip
resolved.

User rows are provisioned just-in-time with `upsert` on first request. `upsert` rather than
`findUnique`-then-`create` because the latter races: two concurrent first requests both see no
row, both insert, one fails on the unique constraint.

---

## 4. Data access

### Pagination

Cursor (keyset), not offset — [`server/db/pagination.ts`](../src/server/db/pagination.ts).

- **Correctness**: in a feed ordered by `createdAt desc`, a post created between page 1 and
  page 2 shifts every subsequent row, so offset paging duplicates and skips items.
- **Cost**: `OFFSET n` makes the database walk and discard n rows; a cursor is an index seek.

Queries take `limit + 1` and discard the extra row, which answers "is there another page?"
without a second `count`. Ordering is always `[{ createdAt: desc }, { id: desc }]` — `createdAt`
alone is not a stable sort, and an unstable sort makes cursor pagination skip rows.

`getPosts()` and `getAllUsers()` previously had no bound at all. That is fine with 20 rows and
fatal with 20,000, and the failure arrives as a production timeout rather than a review comment.

### Selectors

[`server/db/selectors.ts`](../src/server/db/selectors.ts) holds every Prisma shape once. One
30-line post `include` block was previously duplicated verbatim four times across two files, so
a field added to the feed silently failed to appear on the profile tabs.

`satisfies` rather than a type annotation: it validates against Prisma's generated types while
preserving the literal shape, so query return types stay narrowed.

**Comments are not included in the feed query.** The old query eagerly loaded every comment
(with every comment author) for every post, then rendered only `comments.length` — while also
fetching the `_count.comments` it never used. Payload grew as O(posts × comments). Comments now
load on disclosure.

---

## 5. Design system

Tailwind v4, CSS-first. All tokens live in
[`src/app/globals.css`](../src/app/globals.css). There is no `tailwind.config.ts` — the one that
existed was a **v3** config that v4 never loaded (no `@config` directive), and its colour values
had silently diverged from the ones actually in use.

| Layer      | Where                                     | Note                                                             |
| ---------- | ----------------------------------------- | ---------------------------------------------------------------- |
| Colour     | `:root` / `.dark`                         | `oklch`, neutrals carry ~0.005 chroma on a cool axis (hue 286)   |
| Semantic   | `--like` `--comment` `--follow` `--brand` | Replaced ~14 hardcoded `text-red-500`-style literals             |
| Elevation  | `--elevation-1..3`                        | Two-part shadows; dark mode elevates by lightness, not shadow    |
| Motion     | `--duration-*` `--ease-*`                 | Mirrored in TS by [`lib/motion.ts`](../src/lib/motion.ts)        |
| Typography | `--tracking-*`                            | Negative tracking on display sizes, applied by role              |
| Z-index    | `@utility z-nav` etc.                     | v4 has no z-index theme namespace, so named layers are utilities |
| Composites | `@utility surface-panel` `app-ambient`    | Each replaced a class string copy-pasted into 3+ files           |

**Primary is high-contrast neutral, not a brand hue.** This is the Linear/Vercel/Stripe
convention: the primary action is the darkest thing on the page, so it wins attention without
spending colour — which leaves colour free to _mean_ something. The brand hue appears
unconditionally in exactly one place, the focus ring, which makes keyboard focus both obvious
and on-brand.

`z-index` deserves a note: nine unrelated cards previously carried `z-50`, alongside an invalid
`z-5`, an inline `zIndex: -1` and a `z-10` wrapper. When every element claims the top layer,
ordering is decided by document position — i.e. by accident.

### Removing the animated backgrounds

The app rendered a full-viewport decorative layer behind every route: a canvas ripple grid in
light mode, a 448-line `ogl`/WebGL cyan light-ray shader in dark mode. Both were deleted. What
that bought:

- **A leak.** The ripple grid started a `requestAnimationFrame` loop whose cleanup removed its
  event listeners but never called `cancelAnimationFrame`. Every theme toggle orphaned a
  permanent 60fps loop.
- **A WCAG 2.3.3 failure.** Neither consulted `prefers-reduced-motion`.
- Continuous GPU and main-thread work for the whole session, on every route, on battery.
- A ~30KB `ogl` dependency serving decoration only.
- 590 of ~1,900 non-shadcn component lines — 31% of the component code was background.
- And it was miswired: the wrapper branched on `theme`, not `resolvedTheme`, and the default is
  `"system"` — so light-mode visitors got the dark-mode shader.

Replaced by [`app-ambient`](../src/app/globals.css): a radial wash plus a masked grid in themed
tokens. No JavaScript, no frames, correct in both themes, nothing to reduce.

### Motion

Motion is used in four places, each for a stated reason: spring feedback on the like button
(confirming an optimistic action registered), progressive disclosure for comment threads and
the upload panel, staggered entry for **newly appended** list items only, and a count
crossfade. Server-rendered items never animate — a feed that fades in on every navigation reads
as slow, not smooth.

Every call site resolves its transition through
[`withReducedMotion`](../src/lib/motion.ts), which substitutes a zero-duration transition rather
than skipping the animation, keeping the component tree identical across both branches.

---

## 6. Accessibility

Not a checklist item — several of these were correctness bugs:

- Icon-only controls (delete, menu, theme, clear-search) had **no accessible name**; the delete
  button announced as "button".
- Eight avatars per feed page were unlabelled `<img>` elements.
- Like state was conveyed by fill colour alone. It is now `aria-pressed`.
- Every profile field in the edit dialog used a `<Label>` with no `htmlFor`.
- The signed-out sidebar prompt — the app's only conversion surface — was rendered at
  `opacity-30`, putting its body text near 1.5:1 contrast, and greeted first-time visitors with
  "Welcome Back!".
- A skip link now precedes the header, which holds up to six focusable controls.
- The comment composer submits on `⌘/Ctrl+Enter`; plain `Enter` inserts a newline, because a
  comment box that submits on Enter cannot hold a multi-line comment.
- `sonner` replaced `react-hot-toast`, which renders no `aria-live` region — for an app whose
  only mutation feedback is a toast, that made the entire feedback channel inaudible.

---

## 7. Testing

81 tests over the layers where a bug is silent and expensive: validation schemas, the action
boundary, pagination arithmetic, domain mappers, URL sanitisation. Components are covered by
the type system and the build; chasing coverage through JSX produces brittle tests, not
confidence.

The suite has already earned its place. `user.schema.test.ts` caught a bug I had written: the
website validator did its own scheme detection with `/^https?:\/\//` and prepended `https://` to
anything else, so `file:///etc/passwd` became `https://file:///etc/passwd` — a valid https URL
pointing at a host named "file". Both sides now share `toSafeExternalUrl`.

`server-only` is aliased to a stub in `vitest.config.ts`. The real guard stays active for the
Next build, which is the only place it can actually protect anything — and it did: the first
production build failed because `error.tsx` (a client component) reached server code through the
page shell. That is why `page-shell.tsx` takes its sidebar as a prop.

---

## 8. Known tradeoffs and unfinished work

Listed because a reviewer will ask, and because "not done" is more useful than silence.

| Item                        | Current state                                                                                                                  | The right fix                                                                                                                                                                                                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Content-Security-Policy** | Absent. Other security headers are set in `next.config.ts`.                                                                    | Needs per-request nonces through middleware (Next's bootstrap and `next-themes`' anti-flash script are both inline) plus Clerk's frame/connect allowlist. A wrong CSP fails closed and white-screens production, so it belongs in its own change with browser verification. |
| **Rate limiting**           | In-process fixed window, so the effective limit is `limit × instances` on a serverless deploy.                                 | Swap the store for Upstash Redis. The interface in `server/rate-limit.ts` already matches `Ratelimit.limit()`, so it is a one-file change with no call-site edits.                                                                                                          |
| **User provisioning**       | Just-in-time `upsert` on first request.                                                                                        | A Clerk `user.created` webhook, so the row exists before the first request. JIT remains a correct fallback either way — webhooks can be delayed or dropped.                                                                                                                 |
| **Entity ids**              | CUID **v1** (`@default(cuid())`), which embeds a timestamp — post ids disclose roughly when they were created. Zod flags this. | `@default(cuid(2))` plus a backfill. It is a database migration, not a validation change, which is why `lib/schema.ts` validates v1 with a documented suppression rather than loosening to `z.string()`.                                                                    |
| **Directory search**        | `ILIKE '%term%'`, which cannot use a btree index. Bounded by pagination.                                                       | A `pg_trgm` GIN index.                                                                                                                                                                                                                                                      |
| **End-to-end tests**        | None.                                                                                                                          | Playwright over the sign-in → post → like → comment path. Needs browser infrastructure and a seeded test database.                                                                                                                                                          |
| **Feed ranking**            | Reverse-chronological over all posts; it is not a following-based feed.                                                        | Product decision, not a technical one.                                                                                                                                                                                                                                      |
| **Real-time**               | None. Notifications appear on navigation.                                                                                      | The README previously claimed real-time; it did not exist and the claim has been removed.                                                                                                                                                                                   |

---

## 9. Conventions

- **Files** are `kebab-case`, everywhere. The previous mix of `PascalCase.tsx` in `components/`
  and `kebab-case.tsx` in `components/ui/` is a case-sensitivity bug waiting for a Linux CI
  runner.
- **Comments explain why, never what.** If a comment restates the code, delete it.
- **No `any`.** Enforced.
- **Magic numbers get a name and a reason.** `POST_CONTENT_MAX_LENGTH`, `RATE_LIMITS`,
  `STAGGER_MAX_ITEMS` all state why they are what they are.
- **`readonly` on domain types and props.** Mutating a prop is never intentional.
- **Discriminated unions over optional-field bags.** `AppNotification` is keyed on `kind`, so
  `notification.comment` only _exists_ on the COMMENT variant — the compiler rules out illegal
  combinations instead of the reader. The previous shape forced every consumer to re-derive
  which field combinations were legal, inline, in JSX.
- **Run `npm run verify` before opening a PR.**
