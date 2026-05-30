# Markdown Workspace

A self-hosted, private Markdown editor with live split-view preview, synchronized scrolling, tags, dark mode, and Google OAuth — built with Next.js 14, MySQL, Redis, and Docker.

![Markdown Workspace — guest scratchpad with live split-view](docs/screenshot.png)

## Features

- **Open to all** — write and preview Markdown immediately without signing in
- **Local auto-save** — guest scratchpad persists in `localStorage` automatically
- **Sign in to save** — Google OAuth gates document persistence and sharing only
- **Tags** — add up to 10 tags per document; filter sidebar by tag
- **Public / private toggle** — generate a shareable link per document
- **Split-view with sync scroll** — editor and preview scroll in lockstep
- **Dark mode** — persists across sessions via `localStorage`
- **Pluggable storage** — swap between local filesystem and AWS S3 with one env var

---

## Requirements

| Tool           | Version |
|----------------|---------|
| Node.js        | 20+     |
| npm            | 9+      |
| MySQL          | 8.0+    |
| Redis          | 7+      |
| Docker         | 24+     |
| Docker Compose | 2.20+   |

---

## Quick Start (Docker — recommended)

### 1. Clone and configure

```bash
git clone https://github.com/harshitsidhwa/self-hosted-markdown-editor.git
cd self-hosted-markdown-editor
cp .env.example .env
```

Edit `.env` — every value marked `change_me` must be replaced:

```bash
# Generate a strong secret
openssl rand -base64 32
```

### 2. Google OAuth setup

1. Go to [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials)
2. Create an **OAuth 2.0 Client ID** (Web application)
3. Add **Authorized redirect URI**: `https://your-domain.com/api/auth/callback/google`
4. Copy **Client ID** and **Client Secret** into `.env`

### 3. Start all services

```bash
docker compose up --build -d
```

Services started:
- `mysql` — MySQL 8 with persistent named volume
- `redis` — Redis 7 with LRU eviction and AOF persistence
- `migrate` — one-shot Prisma migration runner
- `app` — Next.js 14 standalone server

Visit **http://localhost:3000**.

### 4. Logs and shutdown

```bash
docker compose logs -f app       # stream app logs
docker compose down              # stop, keep volumes
docker compose down -v           # stop and remove all data
```

---

## Local Development (without Docker)

```bash
# Start backing services
docker run -d --name md-mysql \
  -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=markdown_workspace \
  -e MYSQL_USER=mduser -e MYSQL_PASSWORD=mdpassword \
  -p 3306:3306 mysql:8.0

docker run -d --name md-redis -p 6379:6379 redis:7-alpine

# Install deps and apply migrations
npm install
cp .env.example .env.local       # fill in values for local
npx prisma migrate dev

# Start
npm run dev
```

Open http://localhost:3000.

---

## Storage

Documents are stored in **two places**:

| Layer | What is stored | Where |
|-------|---------------|-------|
| MySQL | Metadata: title, slug, tags, word count, owner, timestamps | `documents` table |
| Storage backend | Raw Markdown content | Local filesystem **or** AWS S3 — selected by `STORAGE_PROVIDER` |

### Local filesystem (default)

Files are written to:
```
<MARKDOWN_DIR>/<userId>/<slug>.md
```

Default path (Docker): `/app/data/markdown` (mounted as a named volume `markdown_data`).  
Default path (local dev): `./data/markdown`.

### AWS S3

Set `STORAGE_PROVIDER=s3` and supply your bucket details. Files are written as S3 objects with key:
```
<AWS_S3_PREFIX><userId>/<slug>.md
```

Default prefix: `markdown/`.

**IAM role (recommended for EC2/ECS):** Leave `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` blank — the AWS SDK discovers credentials automatically via the instance metadata service.

**Static credentials (CI/CD, local testing):**
```env
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
```

Minimum IAM policy for the bucket:
```json
{
  "Effect": "Allow",
  "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
  "Resource": "arn:aws:s3:::your-bucket-name/markdown/*"
}
```

### Adding a new storage provider (GCS, Azure Blob, etc.)

The storage layer uses the **Strategy pattern**:

```
src/lib/storage/
├── types.ts      ← StorageProvider interface (the contract)
├── local.ts      ← LocalStorageProvider
├── s3.ts         ← S3StorageProvider
└── index.ts      ← factory: reads STORAGE_PROVIDER, returns singleton
```

To add GCS:
1. Create `src/lib/storage/gcs.ts` implementing `StorageProvider`
2. Add `case "gcs":` to the factory switch in `src/lib/storage/index.ts`
3. Document the new env vars in `.env.example`

---

## Database Migrations

Migrations live in `prisma/migrations/` and are applied automatically by the `migrate` Docker service.

| Migration | Description |
|-----------|-------------|
| `0001_init` | Full initial schema: users, accounts, sessions, documents |
| `0002_add_tags_public` | Adds `tags` (JSON array) and `isPublic` to documents |

```bash
# Dev — generate + apply a new migration from schema diff
npx prisma migrate dev --name <description>

# Production — apply pending migrations without generating
npx prisma migrate deploy

# Reset (dev only — destroys all data)
npx prisma migrate reset
```

---

## Project Structure

```
self-hosted-markdown-editor/
├── docs/
│   └── screenshot.png
├── data/markdown/              # Raw .md files (local provider, Docker volume)
├── prisma/
│   ├── schema.prisma
│   └── migrations/
│       ├── 0001_init/
│       └── 0002_add_tags_public/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/   # NextAuth handler
│   │   │   ├── documents/            # CRUD: GET POST PATCH DELETE
│   │   │   └── health/               # /api/health
│   │   ├── page.tsx
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── Workspace.tsx             # App shell, dark mode, scratchpad autosave
│   │   ├── MarkdownEditor.tsx        # Split editor, sync scroll, tag row
│   │   ├── DocumentList.tsx          # Sidebar list with tag filter
│   │   ├── TagInput.tsx              # Chip-style tag input
│   │   ├── SignInModal.tsx
│   │   └── SessionProvider.tsx
│   ├── hooks/useDocuments.ts
│   ├── lib/
│   │   ├── auth.ts                   # NextAuth options
│   │   ├── prisma.ts                 # Singleton Prisma client
│   │   ├── redis.ts                  # Singleton ioredis + cache helpers
│   │   ├── filesystem.ts             # Pure utils: countWords, generateSlug
│   │   └── storage/
│   │       ├── types.ts              # StorageProvider interface
│   │       ├── local.ts              # LocalStorageProvider
│   │       ├── s3.ts                 # S3StorageProvider
│   │       └── index.ts             # Factory + singleton
│   └── types/
│       ├── document.ts
│       └── next-auth.d.ts
├── .env.example
├── Dockerfile                        # Multi-stage: deps → builder → runner
├── docker-compose.yml
├── CLAUDE.md
└── AGENTS.md
```

---

## Architecture

```
Browser
  │
  ▼
Next.js 14 (App Router)
  │
  ├─── MySQL (Prisma)   ← document metadata, users, sessions
  │
  ├─── Redis (ioredis)  ← document content cache (5-min TTL, LRU)
  │
  └─── Storage Provider ← raw .md content
         ├── local  →  data/markdown/<userId>/<slug>.md
         └── s3     →  s3://<bucket>/<prefix><userId>/<slug>.md
```

**Read path:** Redis hit → return. Miss → read from storage provider → cache → return.  
**Write path:** Write to storage provider → update MySQL metadata → invalidate + repopulate Redis.

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXTAUTH_URL` | Yes | Full public URL, e.g. `https://notes.example.com` |
| `NEXTAUTH_SECRET` | Yes | Random secret (`openssl rand -base64 32`) |
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth 2.0 client ID |
| `GOOGLE_CLIENT_SECRET` | Yes | Google OAuth 2.0 client secret |
| `DATABASE_URL` | Yes | Prisma MySQL DSN |
| `REDIS_HOST` | Yes | Redis hostname |
| `REDIS_PORT` | No | Redis port (default: `6379`) |
| `REDIS_PASSWORD` | No | Redis password |
| `STORAGE_PROVIDER` | No | `local` (default) or `s3` |
| `MARKDOWN_DIR` | No | Local file path (default: `./data/markdown`) |
| `AWS_REGION` | S3 only | AWS region, e.g. `us-east-1` |
| `AWS_S3_BUCKET` | S3 only | S3 bucket name |
| `AWS_S3_PREFIX` | No | S3 key prefix (default: `markdown/`) |
| `AWS_ACCESS_KEY_ID` | S3 only* | Static credentials — omit when using IAM role |
| `AWS_SECRET_ACCESS_KEY` | S3 only* | Static credentials — omit when using IAM role |

---

## Security

- Session tokens stored in MySQL via Prisma adapter — no JWT in cookies
- Document ownership enforced on every mutation — users can only modify their own documents
- Public documents are readable without auth but only editable by their owner
- Security headers on all responses: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, HSTS
- Redis password protected; not exposed on the host network in production
- S3 keys scoped to `<prefix><userId>/` — no cross-user path traversal possible

## Health Check

```
GET /api/health
→ 200 { status: "ok",      checks: { mysql: "ok",    redis: "ok" } }
→ 503 { status: "degraded", checks: { mysql: "error", redis: "ok" } }
```
