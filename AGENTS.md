# AGENTS.md — Markdown Workspace

Instructions for AI coding agents (Claude Code, Codex, Copilot Workspace, etc.) working in this repository.

## What this project is

A self-hosted Markdown writing workspace. Guests can write and preview without auth; they need to sign in (Google OAuth) only to save or share documents. Built with Next.js 14 App Router, MySQL, Redis, and Docker. Document content is stored via a pluggable **Strategy-pattern** storage backend (local filesystem or AWS S3).

## Critical invariants — never break these

1. **Auth boundary**: mutations (POST/PATCH/DELETE on `/api/documents`) always require a valid session. Public GET of a single document (`?id=`) is allowed only when `isPublic: true`.

2. **No markdown content in MySQL**: the `documents` table stores metadata. Content goes to the active storage provider (`getStorageProvider().write()`). Never add a `content` column to the schema.

3. **`authOptions` location**: it must live in `src/lib/auth.ts`. Exporting it from `[...nextauth]/route.ts` breaks the Next.js build.

4. **Storage goes through the factory**: never call `fs.*` or the AWS SDK directly in route handlers. Always use `getStorageProvider()` from `@/lib/storage`.

5. **`storageRef` is opaque**: `documents.filePath` stores whatever `provider.resolvePath()` returns — a local path for the local provider, an S3 key for the S3 provider. Never parse or construct this value outside the provider.

6. **Path safety**: `resolvePath()` in each provider sanitises userId and slug. Never interpolate user input directly into file paths or S3 keys.

7. **Soft deletes**: set `isActive: false` on documents; never hard-delete rows.

8. **Cache invalidation**: every write to storage must be followed by `invalidateCachedDocument(id)`. Redis errors are non-fatal — catch and log.

## Repository map

```
src/lib/auth.ts                     ← NextAuth options (single source of truth)
src/lib/prisma.ts                   ← Singleton Prisma client
src/lib/redis.ts                    ← Singleton ioredis + cache helpers
src/lib/filesystem.ts              ← Pure utils only: countWords, generateSlug
src/lib/storage/
  types.ts                          ← StorageProvider interface
  local.ts                          ← LocalStorageProvider
  s3.ts                             ← S3StorageProvider (AWS SDK v3)
  index.ts                          ← getStorageProvider() factory + singleton
src/app/api/documents/route.ts      ← Main CRUD API
src/components/Workspace.tsx        ← App shell, dark mode, scratchpad autosave
src/components/MarkdownEditor.tsx   ← Split editor, sync scroll, tag input row
src/components/TagInput.tsx         ← Chip-style tag input
src/components/DocumentList.tsx     ← Sidebar list with tag filter
src/hooks/useDocuments.ts           ← Client-side document state + API calls
src/types/document.ts               ← DocumentMeta / DocumentWithContent
prisma/schema.prisma                ← Database schema
prisma/migrations/                  ← SQL migration files (in order)
```

## Adding a storage provider

To add GCS, Azure Blob, or any other backend:

1. Create `src/lib/storage/gcs.ts`:
   ```typescript
   import type { StorageProvider } from "./types";
   export class GCSStorageProvider implements StorageProvider {
     readonly name = "gcs";
     resolvePath(userId: string, slug: string): string { ... }
     async write(ref: string, content: string): Promise<void> { ... }
     async read(ref: string): Promise<string> { ... }
     async delete(ref: string): Promise<void> { ... }
   }
   ```

2. Add to the factory switch in `src/lib/storage/index.ts`:
   ```typescript
   case "gcs":
     provider = new GCSStorageProvider({ ... });
     break;
   ```

3. Document new env vars in `.env.example` and the README Storage section.

## Making schema changes

1. Edit `prisma/schema.prisma`
2. Run `npx prisma migrate dev --name <name>`
3. Copy generated SQL into `prisma/migrations/<number>_<name>/migration.sql`
4. Update `src/types/document.ts` if the API response shape changes

## Adding an API endpoint

- New file under `src/app/api/<resource>/route.ts`
- Export named handlers: `GET`, `POST`, `PATCH`, `DELETE`
- Always `getServerSession(authOptions)` guard for mutations
- Always validate body with Zod before any DB/storage call
- Follow helper pattern: `unauthorized()`, `badRequest()`, `notFound()`, `serverError()`

## Environment

All env vars documented in `.env.example` and the README. Key ones:

| Variable | When needed |
|----------|-------------|
| `STORAGE_PROVIDER` | Always — `"local"` or `"s3"` |
| `MARKDOWN_DIR` | `STORAGE_PROVIDER=local` |
| `AWS_REGION`, `AWS_S3_BUCKET` | `STORAGE_PROVIDER=s3` |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | S3 with static creds (omit for IAM role) |
| `NEXTAUTH_SECRET` | Always — `openssl rand -base64 32` |

## Pre-submit checklist

- [ ] `npm run build` passes with zero TypeScript errors
- [ ] `npm run lint` passes
- [ ] Guest (no session): page loads, scratchpad editable, mutations return 401
- [ ] Authenticated user: create / edit (autosave) / tag / delete documents all work
- [ ] Tag filter in sidebar works correctly
- [ ] Public/private toggle: public doc readable without auth
- [ ] Dark mode persists across page reloads
- [ ] `GET /api/health` returns 200 with MySQL and Redis running
- [ ] If storage provider changed: `getStorageProvider().name` logs the correct value on startup
