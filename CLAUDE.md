# CLAUDE.md — Markdown Workspace

Instructions for Claude Code when working in this repository.

## Stack

- **Framework**: Next.js 14 App Router (TypeScript strict mode)
- **Styling**: Tailwind CSS v3 with `darkMode: "class"` and `@tailwindcss/typography`
- **Auth**: NextAuth.js v4 with Google OAuth, Prisma adapter, database sessions
- **Database**: MySQL 8 via Prisma ORM — metadata only (never content)
- **Cache**: Redis 7 via ioredis — document content cache (5-min TTL, LRU)
- **Storage**: Pluggable via Strategy pattern — local filesystem or AWS S3
- **Containerization**: Multi-stage Dockerfile + Docker Compose

## Storage Architecture (Strategy Pattern)

Document content is stored via a swappable `StorageProvider`:

```
src/lib/storage/
├── types.ts     ← StorageProvider interface (the contract)
├── local.ts     ← LocalStorageProvider  (STORAGE_PROVIDER=local)
├── s3.ts        ← S3StorageProvider     (STORAGE_PROVIDER=s3)
└── index.ts     ← getStorageProvider()  factory + globalThis singleton
```

**The interface:**
```typescript
interface StorageProvider {
  readonly name: string;
  resolvePath(userId: string, slug: string): string;
  write(storageRef: string, content: string): Promise<void>;
  read(storageRef: string): Promise<string>;
  delete(storageRef: string): Promise<void>;
}
```

**The factory** (`src/lib/storage/index.ts`) reads `STORAGE_PROVIDER` at startup and returns a singleton. In dev it is cached on `globalThis` to survive hot-reloads.

**To add a new provider (e.g. GCS):**
1. Create `src/lib/storage/gcs.ts` implementing `StorageProvider`
2. Add `case "gcs":` to the switch in `index.ts`
3. Document new env vars in `.env.example` and `README.md`

**`src/lib/filesystem.ts`** now contains only two pure utility functions: `countWords` and `generateSlug`. All I/O has been removed from it.

## Key Conventions

### File layout
- API routes: `src/app/api/`
- Server-only code: `src/lib/` (Prisma, Redis, storage, auth)
- Client components: `src/components/`
- Custom hooks: `src/hooks/`
- Shared types: `src/types/`

### Auth
- `authOptions` lives in `src/lib/auth.ts` — **never** export it from a route file (Next.js build error)
- Session augmented with `user.id` in `src/types/next-auth.d.ts`
- `getServerSession(authOptions)` in server components and API routes
- `useSession()` / `signIn()` / `signOut()` in client components

### Database
- Never store markdown content in MySQL — only metadata (title, slug, filePath, wordCount, tags, isPublic)
- `filePath` column stores the opaque storage reference returned by `provider.resolvePath()`
- Soft-delete: set `isActive: false`, never hard-delete rows
- Tags stored as JSON array string in `tags TEXT` — use `parseTags()` / `serializeTags()` in the API route

### Storage (critical rules)
- Always call `getStorageProvider()` — never import `fs` or the AWS SDK directly in route handlers
- The `storageRef` returned by `resolvePath()` is the value stored in `documents.filePath`
- After any write, always invalidate the Redis cache with `invalidateCachedDocument(id)`
- Redis errors are non-fatal — catch, log, fall back to storage provider

### API routes
- All mutations (POST/PATCH/DELETE) require auth — return 401 immediately if no session
- GET for a single document (`?id=`) is public when `isPublic: true`
- Validate all request bodies with Zod before touching DB or storage
- Order: validate → check ownership → storage op → DB op → cache op → respond

### Components
- `Workspace.tsx` owns dark mode toggle and guest scratchpad localStorage autosave
- `MarkdownEditor.tsx` handles sync scroll via scroll ratio between textarea and preview div
- `TagInput.tsx` — Enter/comma/space adds a tag; Backspace on empty removes last tag
- `DocumentList.tsx` — clicking a tag chip sets `filterTag` state in `Workspace`

### Dark mode
- Controlled via `dark` class on `<html>` (Tailwind `darkMode: "class"`)
- Stored in `localStorage["md-dark"]`; falls back to `prefers-color-scheme` on first load
- Always use `dark:` Tailwind variants — never inline JS conditionals for theming

## Running Locally

```bash
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

Needs MySQL + Redis. See README.md for Docker one-liners.

## Adding a Feature

1. **DB change**: edit `prisma/schema.prisma` → `npx prisma migrate dev --name <name>` → add SQL to `prisma/migrations/`
2. **New storage provider**: implement `StorageProvider` → add factory case → update `.env.example`
3. **New API endpoint**: `src/app/api/<resource>/route.ts` with Zod + auth check
4. **New UI**: `src/components/`, wired through `Workspace.tsx`

## Build & Lint

```bash
npm run build   # must pass with zero TS errors
npm run lint
```

## Docker

```bash
docker compose up --build         # full stack
docker compose up --build app     # rebuild only app container
docker compose logs -f app
```

## Do Not

- Export `authOptions` from `[...nextauth]/route.ts` — Next.js build will reject it
- Store markdown content in MySQL — content goes through the storage provider
- Call `fs.*` or the AWS SDK directly in route handlers — use `getStorageProvider()`
- Use `any` — use `unknown` + type narrowing
- Skip Zod validation on API inputs
- Hard-code light/dark colours in JS — use `dark:` Tailwind variants
