import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import type { Readable } from "stream";
import type { StorageProvider } from "./types";

function streamToString(stream: Readable): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
    stream.on("error", reject);
  });
}

interface S3StorageProviderOptions {
  region: string;
  bucket: string;
  /** Optional key prefix, e.g. "markdown/" — trailing slash is required if set */
  prefix?: string;
  /** Omit when using IAM role / instance profile */
  accessKeyId?: string;
  secretAccessKey?: string;
}

export class S3StorageProvider implements StorageProvider {
  readonly name = "s3";
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly prefix: string;

  constructor(opts: S3StorageProviderOptions) {
    if (!opts.bucket) throw new Error("S3StorageProvider: AWS_S3_BUCKET is not set");
    if (!opts.region) throw new Error("S3StorageProvider: AWS_REGION is not set");

    this.bucket = opts.bucket;
    this.prefix = opts.prefix ?? "";

    this.client = new S3Client({
      region: opts.region,
      // When running on EC2/ECS with an IAM role, omit explicit credentials —
      // the SDK discovers them automatically via the instance metadata service.
      ...(opts.accessKeyId && opts.secretAccessKey
        ? {
            credentials: {
              accessKeyId: opts.accessKeyId,
              secretAccessKey: opts.secretAccessKey,
            },
          }
        : {}),
    });
  }

  resolvePath(userId: string, slug: string): string {
    const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, "");
    const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "");
    if (!safeUser || !safeSlug) throw new Error("Invalid userId or slug for S3 key");
    return `${this.prefix}${safeUser}/${safeSlug}.md`;
  }

  async write(storageRef: string, content: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: storageRef,
        Body: content,
        ContentType: "text/markdown; charset=utf-8",
      })
    );
  }

  async read(storageRef: string): Promise<string> {
    try {
      const response = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: storageRef })
      );
      if (!response.Body) return "";
      return await streamToString(response.Body as Readable);
    } catch (err: unknown) {
      const name = (err as { name?: string }).name ?? "";
      if (name === "NoSuchKey" || name === "NotFound") return "";
      throw err;
    }
  }

  async delete(storageRef: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteObjectCommand({ Bucket: this.bucket, Key: storageRef })
      );
    } catch (err: unknown) {
      const name = (err as { name?: string }).name ?? "";
      if (name === "NoSuchKey" || name === "NotFound") return;
      throw err;
    }
  }
}
