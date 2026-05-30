# AGENTS.md — Markdown Workspace

Instructions for AI coding agents (Claude Code, Codex, Copilot Workspace, etc.) working in this repository.

## What this project is

A self-hosted Markdown writing workspace. Guests can write and preview without auth; they need to sign in (Google OAuth) only to save or share documents. Built with Next.js 14 App Router, MySQL, Redis, and Docker.

## Critical rules

### Never break these invariants

1. **Auth boundary**: mutations (POST/PATCH/DELETE on `/api/documents`) always require a valid session. Public GET of a single document is allowed only when `isPublic: true`. Do not weaken this.

2. **No markdown in MySQL**: the `documents` table stores metadata. Content goes to `data/markdown/<userId>/<slug>.md` via `src/lib/filesystem.ts`. Never add a `content` column to the schema.

3. **`authOptions` location**: it must live in `src/lib/auth.ts` and be imported from there. Exporting it from `[...nextauth]/route.ts` breaks the Next.js build.

4. **Path safety**: always use `resolveFilePath(slug, userId)` from `src/lib/filesystem.ts`. Never interpolate user input directly into file paths.

5. **Soft deletes**: set `isActive: false` on documents; never hard-delete rows. This preserves referential integrity and audit trails.

6. **Cache invalidation**: any write to a `.md` file must be followed by `invalidateCachedDocument(id)`. Redis errors are non-fatal but must be caught and logged.

## Repository map

```
src/lib/auth.ts          ← NextAuth options (single source of truth)
src/lib/prisma.ts        ← Singleton Prisma client
src/lib/redis.ts         ← Singleton ioredis + cache helpers
src/lib/filesystem.ts   ← Safe path resolution, read/write/delete .md files
src/app/api/documents/route.ts  ← Main CRUD API
src/components/Workspace.tsx    ← App shell, dark mode, scratchpad autosave
src/components/MarkdownEditor.tsx  ← Split editor, sync scroll, tag input row
src/components/TagInput.tsx     ← Chip-style tag input
src/components/DocumentList.tsx ← Sidebar list with tag filter
src/hooks/useDocuments.ts       ← Client-side document state and API calls
src/types/document.ts           ← DocumentMeta / DocumentWithContent
prisma/schema.prisma            ← Database schema
prisma/migrations/              ← SQL migration files (in order)
```

## Making schema changes

1. Edit `prisma/schema.prisma`
2. Run `npx prisma migrate dev --name <descriptive_name>`
3. Copy the generated SQL into `prisma/migrations/<number>_<name>/migration.sql` for documentation
4. Update the types in `src/types/document.ts` if the change affects API responses
5. Update `parseTags`/`serializeTags` helpers in the API route if touching the `tags` column

## Adding an API endpoint

- Create a new file under `src/app/api/<resource>/route.ts`
- Export named handlers: `GET`, `POST`, `PATCH`, `DELETE`
- Always check `getServerSession(authOptions)` for mutations
- Always validate request body with a Zod schema before touching DB or FS
- Follow the response helper pattern: `unauthorized()`, `badRequest()`, `notFound()`, `serverError()`

## Adding a UI component

- Place it in `src/components/`
- Mark client components with `"use client"` at the top
- Use `dark:` Tailwind variants for all colors — never hard-code light/dark conditionally in JS
- Wire it up through `Workspace.tsx` — it's the single orchestration component

## Tags

- Stored as a JSON array string in `documents.tags TEXT`
- Max 10 tags per document, max 32 chars each, lowercase, alphanumeric + hyphens only
- `parseTags(raw: string): string[]` — deserialize from DB
- `serializeTags(tags: string[]): string` — deduplicate, sanitize, serialize to DB
- UI: `TagInput.tsx` — Enter/comma/space adds; Backspace on empty removes last; click filters sidebar

## Local scratchpad

- Content saved to `localStorage["md-scratchpad"]` with 600 ms debounce
- No auth required, no server calls
- On mount, `useScratchpad()` restores from localStorage
- Clicking "Sign in to save" opens `SignInModal` which redirects to Google OAuth

## Environment

All env vars are documented in `.env.example` and `README.md`. Key ones:
- `DATABASE_URL` — Prisma-format MySQL DSN
- `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` — Redis connection
- `NEXTAUTH_SECRET` — must be a strong random value (`openssl rand -base64 32`)
- `MARKDOWN_DIR` — filesystem path for `.md` files (default `./data/markdown`)

## Testing checklist before submitting changes

- [ ] `npm run build` passes with zero TypeScript errors
- [ ] `npm run lint` passes
- [ ] Guest (no session) can load the page and use the scratchpad
- [ ] Guest cannot access `/api/documents` mutations (expect 401)
- [ ] Authenticated user can create, edit (autosave), tag, and delete documents
- [ ] Tags filter the sidebar correctly
- [ ] Public/private toggle works and a public document is readable without auth
- [ ] Dark mode persists across page reloads
- [ ] `GET /api/health` returns 200 when MySQL and Redis are running
