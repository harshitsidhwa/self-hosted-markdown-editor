# Markdown Workspace

A self-hosted, private Markdown editor with live split-view preview, tags, dark mode, and Google OAuth — built with Next.js 14, MySQL, Redis, and Docker.

## Features

- **Open to all** — write and preview Markdown immediately without signing in
- **Local auto-save** — guest scratchpad persists in `localStorage` automatically
- **Sign in to save** — Google OAuth gates document persistence and sharing
- **Tags** — add up to 10 tags per document; filter sidebar by tag
- **Public / private** — toggle a shareable link per document
- **Split-view with sync scroll** — editor and preview scroll in lockstep
- **Dark mode** — persists across sessions via `localStorage`
- **Production-ready** — multi-stage Docker build, Redis cache, Prisma migrations

## Requirements

| Tool          | Version   |
|---------------|-----------|
| Node.js       | 20+       |
| npm           | 9+        |
| MySQL         | 8.0+      |
| Redis         | 7+        |
| Docker        | 24+       |
| Docker Compose| 2.20+     |

## Quick Start (Docker — recommended)

### 1. Clone and configure

```bash
git clone <your-repo-url> markdown-workspace
cd markdown-workspace
cp .env.example .env
```

Edit `.env` and fill in every value:

```env
NEXTAUTH_SECRET=<run: openssl rand -base64 32>
GOOGLE_CLIENT_ID=<from Google Cloud Console>
GOOGLE_CLIENT_SECRET=<from Google Cloud Console>
MYSQL_ROOT_PASSWORD=<strong password>
MYSQL_PASSWORD=<strong password>
REDIS_PASSWORD=<strong password>
```

### 2. Google OAuth setup

1. Go to [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials)
2. Create an **OAuth 2.0 Client ID** (Web application)
3. Add **Authorized redirect URI**: `https://your-domain.com/api/auth/callback/google`
4. Copy the **Client ID** and **Client Secret** into `.env`

### 3. Start all services

```bash
docker compose up --build -d
```

This starts:
- `mysql` — MySQL 8 with a persistent named volume
- `redis` — Redis 7 with LRU eviction and AOF persistence
- `migrate` — one-shot Prisma migration runner
- `app` — Next.js 14 standalone server

The app will be available at **http://localhost:3000**.

### 4. View logs

```bash
docker compose logs -f app
docker compose logs -f migrate
```

### 5. Stop

```bash
docker compose down          # keep volumes
docker compose down -v       # also remove all data volumes
```

## Local Development (without Docker)

### 1. Install dependencies

```bash
npm install
```

### 2. Start MySQL and Redis locally

```bash
# Using Docker for just the datastores
docker run -d --name md-mysql \
  -e MYSQL_ROOT_PASSWORD=root \
  -e MYSQL_DATABASE=markdown_workspace \
  -e MYSQL_USER=mduser \
  -e MYSQL_PASSWORD=mdpassword \
  -p 3306:3306 mysql:8.0

docker run -d --name md-redis \
  -p 6379:6379 redis:7-alpine
```

### 3. Configure environment

```bash
cp .env.example .env.local
```

Update `.env.local`:

```env
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=<openssl rand -base64 32>
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
DATABASE_URL=mysql://mduser:mdpassword@localhost:3306/markdown_workspace
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
MARKDOWN_DIR=./data/markdown
```

### 4. Run migrations

```bash
npx prisma migrate dev
```

### 5. Start dev server

```bash
npm run dev
```

Open http://localhost:3000.

## Database Migrations

Migrations live in `prisma/migrations/`. Prisma applies them in order on `migrate deploy`.

| Migration | Description |
|-----------|-------------|
| `0001_init` | Initial schema: users, accounts, sessions, documents |
| `0002_add_tags_public` | Adds `tags` (JSON array) and `isPublic` to documents |

### Apply manually

```bash
# Development (creates new migrations from schema diff)
npx prisma migrate dev --name <description>

# Production (applies pending migrations, no schema changes)
npx prisma migrate deploy
```

### Reset (development only — destroys all data)

```bash
npx prisma migrate reset
```

## Project Structure

```
markdown-workspace/
├── data/markdown/          # Raw .md files (mounted volume in production)
├── prisma/
│   ├── schema.prisma       # Prisma schema
│   └── migrations/         # SQL migration files
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/  # NextAuth handler
│   │   │   ├── documents/           # CRUD API (GET/POST/PATCH/DELETE)
│   │   │   └── health/              # Health check (/api/health)
│   │   ├── page.tsx        # Root page (server component, passes session)
│   │   ├── layout.tsx      # Root layout with SessionProvider
│   │   └── globals.css     # Tailwind + custom CSS
│   ├── components/
│   │   ├── Workspace.tsx   # Main shell, dark mode, local autosave
│   │   ├── MarkdownEditor.tsx  # Split editor with sync scroll + tags
│   │   ├── DocumentList.tsx    # Sidebar list with tag filter
│   │   ├── TagInput.tsx        # Tag chip input component
│   │   ├── SignInModal.tsx     # Auth modal
│   │   └── SessionProvider.tsx # Client-side NextAuth provider
│   ├── hooks/
│   │   └── useDocuments.ts # API calls + document state
│   ├── lib/
│   │   ├── auth.ts         # NextAuth options
│   │   ├── prisma.ts       # Singleton Prisma client
│   │   ├── redis.ts        # Singleton ioredis client + cache helpers
│   │   └── filesystem.ts   # .md file read/write/delete
│   └── types/
│       ├── document.ts     # DocumentMeta / DocumentWithContent
│       └── next-auth.d.ts  # Session type augmentation
├── .env.example
├── Dockerfile              # Multi-stage: deps → builder → runner
└── docker-compose.yml      # MySQL + Redis + migrate + app
```

## Architecture

```
Browser → Next.js (App Router)
              │
         ┌────┴────┐
         │  MySQL  │  ← document metadata, users, sessions (via Prisma)
         └─────────┘
              │
         ┌────┴────┐
         │  Redis  │  ← document content cache (5-min TTL, LRU)
         └─────────┘
              │
         ┌────┴────┐
         │   FS    │  ← raw .md files at data/markdown/<userId>/<slug>.md
         └─────────┘
```

**Read path:** Redis hit → return cached content. Miss → read from disk → populate Redis → return.  
**Write path:** Write to disk → update MySQL metadata → invalidate + repopulate Redis.

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXTAUTH_URL` | Yes | Full public URL (e.g. `https://notes.example.com`) |
| `NEXTAUTH_SECRET` | Yes | Random secret (`openssl rand -base64 32`) |
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Yes | Google OAuth client secret |
| `DATABASE_URL` | Yes | Prisma-format MySQL DSN |
| `REDIS_HOST` | Yes | Redis hostname |
| `REDIS_PORT` | No | Redis port (default: `6379`) |
| `REDIS_PASSWORD` | No | Redis auth password |
| `MARKDOWN_DIR` | No | Path for .md files (default: `./data/markdown`) |

## Security

- All session tokens stored in MySQL via Prisma adapter (not JWT in cookies)
- Document ownership enforced on every API route — users can only access their own documents
- Public documents are readable by anyone but only editable by their owner
- Security headers set on all responses: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, HSTS, CSP-friendly
- Redis password protected; not exposed on host network in production

## Health Check

```
GET /api/health
```

Returns `200 { status: "ok" }` when MySQL and Redis are reachable. Returns `503 { status: "degraded" }` otherwise. Used by Docker Compose healthcheck.
