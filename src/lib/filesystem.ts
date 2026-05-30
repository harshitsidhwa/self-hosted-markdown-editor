// Pure utility helpers — no I/O.
// All storage I/O goes through getStorageProvider() from @/lib/storage.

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
