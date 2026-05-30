# CLAUDE.md — Markdown Workspace

Instructions for Claude Code when working in this repository.

## Stack

- **Framework**: Next.js 14 App Router (TypeScript, strict mode)
- **Styling**: Tailwind CSS v3 with `darkMode: "class"` and `@tailwindcss/typography`
- **Auth**: NextAuth.js v4 with Google OAuth, Prisma adapter, database sessions
- **Database**: MySQL 8 via Prisma ORM — metadata only
- **Cache**: Redis 7 via ioredis — document content cache (5-min TTL)
- **Storage**: Raw `.md` files on disk at `data/markdown/<userId>/<slug>.md`
- **Containerization**: Multi-stage Dockerfile + Docker Compose

## Key Conventions

### File layout
- API routes live in `src/app/api/`
- Shared server-only code lives in `src/lib/` (Prisma, Redis, filesystem, auth)
- Client components live in `src/components/`
- Custom hooks in `src/hooks/`
- Shared types in `src/types/`

### Auth
- `authOptions` lives in `src/lib/auth.ts` — **never** export it from a route file (Next.js build error)
- Session includes `user.id` via type augmentation in `src/types/next-auth.d.ts`
- `getServerSession(authOptions)` for server components and API routes
- `useSession()` / `signIn()` / `signOut()` for client components

### Database
- Never store markdown content in MySQL — only metadata (title, slug, filePath, wordCount, tags, isPublic)
- Soft-delete pattern: set `isActive: false`, never hard-delete rows
- Tags are stored as a JSON array string in the `tags TEXT` column — use `parseTags()` / `serializeTags()` helpers in the API route

### Redis cache
- Cache key format: `doc:<documentId>`
- TTL: 5 minutes (`CACHE_TTL_SECONDS`)
- Always invalidate cache on write/delete via `invalidateCachedDocument()`
- Redis errors are non-fatal — log and fall back to disk reads

### Filesystem
- Always use `resolveFilePath(slug, userId)` to build file paths — it sanitizes inputs and prevents path traversal
- `writeMarkdownFile` creates parent directories automatically

### API routes
- All mutations (POST/PATCH/DELETE) require auth — return 401 immediately if no session
- GET for a single document with `?id=` is public if `isPublic: true`
- Validate all request bodies with Zod schemas before touching DB or FS
- Structure: validate → check ownership → FS op → DB op → cache op → respond

### Components
- `Workspace.tsx` owns the dark mode toggle and the guest scratchpad local-storage autosave
- `MarkdownEditor.tsx` handles sync scroll between textarea and preview div using scroll ratio
- `TagInput.tsx` — Enter/comma/space adds a tag; Backspace on empty input removes last tag
- `DocumentList.tsx` — clicking a tag chip filters the list; `filterTag` state lives in Workspace

### Dark mode
- Controlled via `dark` class on `<html>` (Tailwind `darkMode: "class"`)
- Stored in `localStorage["md-dark"]`; falls back to `prefers-color-scheme` on first load
- All components use `dark:` variants — never use inline styles for theming

## Running Locally

```bash
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

Requires MySQL and Redis running — see README.md for Docker one-liners.

## Adding a Feature

1. If it touches the DB schema: edit `prisma/schema.prisma` → run `npx prisma migrate dev --name <name>` → write the corresponding SQL in `prisma/migrations/`
2. If it's a new API endpoint: add it to `src/app/api/` with Zod validation and auth check
3. If it's UI: add a component in `src/components/`, wire it up in `Workspace.tsx`
4. Keep server-only code (Prisma, Redis, FS) out of client components

## Build & Type Check

```bash
npm run build   # must pass with zero errors before merging
npm run lint    # ESLint with Next.js config
```

## Docker

```bash
docker compose up --build        # full stack
docker compose up --build app    # rebuild only the Next.js container
docker compose logs -f app       # tail app logs
```

## Do Not

- Do not export `authOptions` from `[...nextauth]/route.ts` — Next.js will reject it
- Do not store markdown content in MySQL
- Do not use `any` — use `unknown` + type narrowing
- Do not skip Zod validation on API inputs
- Do not use `localStorage` in server components or API routes
- Do not use `process.env` directly in client components — pass values as props or use `NEXT_PUBLIC_` prefix
