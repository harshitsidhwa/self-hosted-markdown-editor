import type { StorageProvider } from "./types";
import { LocalStorageProvider } from "./local";
import { S3StorageProvider } from "./s3";

// Re-export so callers only need one import path
export type { StorageProvider } from "./types";

const globalForStorage = globalThis as unknown as {
  storageProvider: StorageProvider | undefined;
};

/**
 * Returns the singleton StorageProvider instance, selected by STORAGE_PROVIDER env var.
 *
 * Supported values:
 *   "local" (default) — writes .md files to MARKDOWN_DIR on the local filesystem
 *   "s3"              — writes .md files to AWS_S3_BUCKET using AWS SDK v3
 *
 * Adding a new provider (e.g. GCS, Azure Blob):
 *   1. Implement StorageProvider in src/lib/storage/gcs.ts
 *   2. Add a new case below
 *   3. Document the required env vars in .env.example and README.md
 */
export function getStorageProvider(): StorageProvider {
  if (globalForStorage.storageProvider) return globalForStorage.storageProvider;

  const providerName = (process.env.STORAGE_PROVIDER ?? "local").toLowerCase().trim();

  let provider: StorageProvider;

  switch (providerName) {
    case "s3":
      provider = new S3StorageProvider({
        region: process.env.AWS_REGION ?? "us-east-1",
        bucket: process.env.AWS_S3_BUCKET ?? "",
        prefix: process.env.AWS_S3_PREFIX ?? "markdown/",
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      });
      break;

    case "local":
    default:
      if (providerName !== "local") {
        console.warn(`[storage] Unknown STORAGE_PROVIDER "${providerName}", falling back to local`);
      }
      provider = new LocalStorageProvider(
        process.env.MARKDOWN_DIR ?? "./data/markdown"
      );
  }

  console.info(`[storage] Provider initialised: ${provider.name}`);

  // Cache on globalThis in dev to survive hot-reloads without re-instantiating
  if (process.env.NODE_ENV !== "production") {
    globalForStorage.storageProvider = provider;
  }

  return provider;
}
