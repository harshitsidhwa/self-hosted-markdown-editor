import fs from "fs/promises";
import path from "path";

const MARKDOWN_DIR = process.env.MARKDOWN_DIR ?? "./data/markdown";

export async function ensureMarkdownDir(): Promise<void> {
  await fs.mkdir(MARKDOWN_DIR, { recursive: true });
}

export function resolveFilePath(slug: string, userId: string): string {
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeUserId || !safeSlug) {
    throw new Error("Invalid userId or slug for filesystem path.");
  }
  return path.join(MARKDOWN_DIR, safeUserId, `${safeSlug}.md`);
}

export async function writeMarkdownFile(
  filePath: string,
  content: string
): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, content, { encoding: "utf-8" });
}

export async function readMarkdownFile(filePath: string): Promise<string> {
  try {
    const content = await fs.readFile(filePath, { encoding: "utf-8" });
    return content;
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as NodeJS.ErrnoException).code === "ENOENT"
    ) {
      return "";
    }
    throw err;
  }
}

export async function deleteMarkdownFile(filePath: string): Promise<void> {
  try {
    await fs.unlink(filePath);
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as NodeJS.ErrnoException).code === "ENOENT"
    ) {
      return;
    }
    throw err;
  }
}

export function countWords(content: string): number {
  return content
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

export function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .substring(0, 100);
}
