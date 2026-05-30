import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getCachedDocument,
  setCachedDocument,
  invalidateCachedDocument,
} from "@/lib/redis";
import {
  resolveFilePath,
  writeMarkdownFile,
  readMarkdownFile,
  deleteMarkdownFile,
  countWords,
  generateSlug,
} from "@/lib/filesystem";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parseTags(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter((t) => typeof t === "string");
  } catch {}
  return [];
}

function serializeTags(tags: string[]): string {
  return JSON.stringify(
    [...new Set(tags.map((t) => t.trim().toLowerCase()).filter((t) => t.length > 0 && t.length <= 32))].slice(0, 10)
  );
}

function formatDoc(doc: {
  id: string; title: string; slug: string; wordCount: number;
  tags: string; isPublic: boolean; createdAt: Date; updatedAt: Date;
}) {
  return { ...doc, tags: parseTags(doc.tags), createdAt: doc.createdAt.toISOString(), updatedAt: doc.updatedAt.toISOString() };
}

const DOC_SELECT = {
  id: true, title: true, slug: true, wordCount: true,
  tags: true, isPublic: true, createdAt: true, updatedAt: true,
} as const;

function unauthorized() { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
function badRequest(msg: string) { return NextResponse.json({ error: msg }, { status: 400 }); }
function notFound(msg = "Document not found") { return NextResponse.json({ error: msg }, { status: 404 }); }
function serverError() { return NextResponse.json({ error: "Internal server error" }, { status: 500 }); }

// ─── Schemas ─────────────────────────────────────────────────────────────────

const TagSchema = z.array(z.string().min(1).max(32)).max(10).default([]);

const CreateSchema = z.object({
  title: z.string().min(1).max(255),
  content: z.string().default(""),
  tags: TagSchema,
  isPublic: z.boolean().default(false),
});

const UpdateSchema = z.object({
  id: z.string().cuid(),
  title: z.string().min(1).max(255).optional(),
  content: z.string().optional(),
  tags: TagSchema.optional(),
  isPublic: z.boolean().optional(),
});

const DeleteSchema = z.object({ id: z.string().cuid() });

// ─── GET ─────────────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const tag = searchParams.get("tag");

    // Public single doc — no auth required
    if (id) {
      const session = await getServerSession(authOptions);
      const userId = session?.user?.id;

      const document = await prisma.document.findFirst({
        where: {
          id,
          isActive: true,
          OR: [{ isPublic: true }, ...(userId ? [{ userId }] : [])],
        },
        select: { ...DOC_SELECT, filePath: true },
      });

      if (!document) return notFound();

      let content = await getCachedDocument(id);
      if (content === null) {
        content = await readMarkdownFile(document.filePath);
        await setCachedDocument(id, content);
      }

      const { filePath: _fp, ...rest } = document;
      return NextResponse.json({ ...formatDoc(rest), content });
    }

    // List — requires auth
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return unauthorized();
    const userId = session.user.id;

    const documents = await prisma.document.findMany({
      where: {
        userId,
        isActive: true,
        ...(tag ? { tags: { contains: tag } } : {}),
      },
      orderBy: { updatedAt: "desc" },
      select: DOC_SELECT,
    });

    return NextResponse.json({ documents: documents.map(formatDoc) });
  } catch (err) {
    console.error("[GET /api/documents]", err);
    return serverError();
  }
}

// ─── POST ─────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return unauthorized();
    const userId = session.user.id;

    let body: unknown;
    try { body = await req.json(); } catch { return badRequest("Invalid JSON body"); }

    const parsed = CreateSchema.safeParse(body);
    if (!parsed.success) return badRequest(parsed.error.errors[0]?.message ?? "Invalid request");

    const { title, content, tags, isPublic } = parsed.data;

    let slug = generateSlug(title);
    const existing = await prisma.document.findFirst({ where: { userId, slug }, select: { id: true } });
    if (existing) slug = `${slug}-${Date.now()}`;

    const filePath = resolveFilePath(slug, userId);
    await writeMarkdownFile(filePath, content);

    const document = await prisma.document.create({
      data: { title, slug, filePath, userId, wordCount: countWords(content), tags: serializeTags(tags), isPublic },
      select: DOC_SELECT,
    });

    await setCachedDocument(document.id, content);
    return NextResponse.json({ document: formatDoc(document), content }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/documents]", err);
    return serverError();
  }
}

// ─── PATCH ────────────────────────────────────────────────────────────────────

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return unauthorized();
    const userId = session.user.id;

    let body: unknown;
    try { body = await req.json(); } catch { return badRequest("Invalid JSON body"); }

    const parsed = UpdateSchema.safeParse(body);
    if (!parsed.success) return badRequest(parsed.error.errors[0]?.message ?? "Invalid request");

    const { id, title, content, tags, isPublic } = parsed.data;

    const existing = await prisma.document.findFirst({
      where: { id, userId, isActive: true },
      select: { id: true, filePath: true },
    });
    if (!existing) return notFound();

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (title !== undefined) updateData.title = title;
    if (tags !== undefined) updateData.tags = serializeTags(tags);
    if (isPublic !== undefined) updateData.isPublic = isPublic;

    if (content !== undefined) {
      await writeMarkdownFile(existing.filePath, content);
      updateData.wordCount = countWords(content);
      await invalidateCachedDocument(id);
      await setCachedDocument(id, content);
    }

    const updated = await prisma.document.update({ where: { id }, data: updateData, select: DOC_SELECT });
    return NextResponse.json({ document: formatDoc(updated) });
  } catch (err) {
    console.error("[PATCH /api/documents]", err);
    return serverError();
  }
}

// ─── DELETE ───────────────────────────────────────────────────────────────────

export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return unauthorized();
    const userId = session.user.id;

    let body: unknown;
    try { body = await req.json(); } catch { return badRequest("Invalid JSON body"); }

    const parsed = DeleteSchema.safeParse(body);
    if (!parsed.success) return badRequest(parsed.error.errors[0]?.message ?? "Invalid request");

    const { id } = parsed.data;
    const existing = await prisma.document.findFirst({ where: { id, userId, isActive: true }, select: { id: true, filePath: true } });
    if (!existing) return notFound();

    await prisma.document.update({ where: { id }, data: { isActive: false, updatedAt: new Date() } });
    await deleteMarkdownFile(existing.filePath);
    await invalidateCachedDocument(id);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/documents]", err);
    return serverError();
  }
}
