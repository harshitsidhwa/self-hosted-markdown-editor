import fs from "fs/promises";
import path from "path";
import type { StorageProvider } from "./types";

export class LocalStorageProvider implements StorageProvider {
  readonly name = "local";
  private readonly baseDir: string;

  constructor(baseDir: string) {
    if (!baseDir) throw new Error("LocalStorageProvider: MARKDOWN_DIR is not set");
    this.baseDir = baseDir;
  }

  resolvePath(userId: string, slug: string): string {
    const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, "");
    const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "");
    if (!safeUser || !safeSlug) throw new Error("Invalid userId or slug for local path");
    return path.join(this.baseDir, safeUser, `${safeSlug}.md`);
  }

  async write(storageRef: string, content: string): Promise<void> {
    await fs.mkdir(path.dirname(storageRef), { recursive: true });
    await fs.writeFile(storageRef, content, { encoding: "utf-8" });
  }

  async read(storageRef: string): Promise<string> {
    try {
      return await fs.readFile(storageRef, { encoding: "utf-8" });
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return "";
      throw err;
    }
  }

  async delete(storageRef: string): Promise<void> {
    try {
      await fs.unlink(storageRef);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return;
      throw err;
    }
  }
}
