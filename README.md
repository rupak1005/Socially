<div align="center">

<img width="88" height="88" alt="Socially" src="https://github.com/user-attachments/assets/42ff96d7-51d4-432e-95ec-db8b575e0dc6" />

# Socially

Short updates, no noise. A small social feed built on the Next.js App Router.

**[Live demo](https://socially-neon.vercel.app/)** · **[Architecture notes](./docs/ARCHITECTURE.md)**

</div>

---

## What it does

Post short text updates with an optional image, follow people, like and comment, and get
notified when someone interacts with you. That is the whole product surface — four routes.

| Route                 | What it is                                                |
| --------------------- | --------------------------------------------------------- |
| `/`                   | Feed, composer, follow suggestions, your activity summary |
| `/explore`            | Searchable directory of people, ranked by followers       |
| `/notifications`      | Likes, comments and follows you received                  |
| `/profile/[username]` | A profile with their posts and the posts they've liked    |

## Stack

**Next.js 15** (App Router, React 19 Server Components) · **TypeScript** ·
**Prisma 6** + **PostgreSQL** · **Clerk** (auth) · **UploadThing** (images) ·
**Tailwind CSS v4** + **shadcn/ui** · **Zod 4** (validation) · **Motion** (animation) ·
**Vitest** (tests)

Tailwind v4 is configured CSS-first — the design tokens live in
[`src/app/globals.css`](./src/app/globals.css) and there is no `tailwind.config.ts`.

## Running it locally

Requires **Node 20.11+** and a PostgreSQL database.

```bash
git clone https://github.com/rupak1005/socially.git
cd socially
npm install

cp .env.example .env.local   # then fill in the values
npm run db:push              # create the schema

npm run dev
```

Open <http://localhost:3000>.

Every environment variable is validated at boot — see [`.env.example`](./.env.example) for
what each one is and where to get it. A missing or malformed value fails immediately with the
field name rather than surfacing later as a confusing runtime error.

You will need a free [Clerk](https://dashboard.clerk.com) application and a free
[UploadThing](https://uploadthing.com/dashboard) app. Any Postgres will do —
[Neon](https://neon.tech) is what the demo uses.

## Scripts

| Script                  | What it does                                           |
| ----------------------- | ------------------------------------------------------ |
| `npm run dev`           | Dev server (Turbopack)                                 |
| `npm run build`         | Production build                                       |
| `npm run verify`        | `typecheck` → `lint` → `test`. Run this before a PR.   |
| `npm run typecheck`     | `tsc --noEmit`                                         |
| `npm run lint`          | ESLint 9, type-aware                                   |
| `npm run format`        | Prettier                                               |
| `npm run test`          | Vitest, single run                                     |
| `npm run test:coverage` | Coverage over the validation, action and domain layers |
| `npm run db:push`       | Push the Prisma schema (development)                   |
| `npm run db:migrate`    | Create and apply a migration                           |
| `npm run db:studio`     | Prisma Studio                                          |

## How the code is organised

```
src/
  app/              Routes only — thin. Metadata, boundaries, composition.
  features/         Vertical slices: posts, users, notifications
    <slice>/
      model/          Domain types, mappers, Zod schemas
      api/            Repository (queries) + server actions (auth, validation, cache)
      components/     UI for this slice
      hooks/          Client state for this slice
      index.ts        Public entry point — the only way in from outside
  components/
    ui/             shadcn/ui primitives. Generic, no app knowledge.
    common/         App-wide building blocks (avatar, empty state, pending button)
    layout/         App shell (nav, sidebar, page shells)
    providers/      Theme, viewer context
  server/           Infrastructure: db, auth, action boundary, rate limiting, env
  lib/              Pure, framework-agnostic helpers (format, url, motion tokens)
```

Two rules are enforced by ESLint rather than by convention:

1. A feature slice reaches a **sibling** slice only through `@/features/<name>`, never its
   internals.
2. Only repositories touch the database. Components and routes consume domain types.

The reasoning behind the layering, the server-action trust boundary, and the design-system
decisions is in **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** — including the parts that
are deliberately unfinished.

## Data model

Six models in [`prisma/schema.prisma`](./prisma/schema.prisma): `User`, `Post`, `Comment`,
`Like`, `Follows`, `Notification`.

`Follows` uses a composite primary key `(followerId, followingId)` so a duplicate follow is
impossible at the database level, and `Like` has a matching unique constraint on
`(userId, postId)`. Constraints, not application checks — the database is the last place a
correctness rule can be bypassed.

## Deployment

Deploys to Vercel with no configuration beyond environment variables. Set the same variables
listed in `.env.example`; `NEXT_PUBLIC_APP_URL` is only needed for a custom domain, since
preview deployments derive their origin automatically.

Use `npx prisma migrate deploy` in production rather than `db:push`.

## License

MIT — see [LICENSE](./LICENSE).

---

Built by [Rupak Kumar](https://github.com/rupak1005).
