export interface StorageProvider {
  /** Human-readable provider name used in logs */
  readonly name: string;

  /**
   * Derive the provider-specific storage reference (file path or S3 key)
   * from a sanitised userId + slug. The returned value is persisted in MySQL
   * as `documents.filePath` and passed back into write/read/delete.
   */
  resolvePath(userId: string, slug: string): string;

  /** Write (create or overwrite) markdown content at storageRef */
  write(storageRef: string, content: string): Promise<void>;

  /**
   * Read markdown content at storageRef.
   * Returns an empty string if the object/file does not exist.
   */
  read(storageRef: string): Promise<string>;

  /**
   * Delete the object at storageRef.
   * Silently succeeds when the object/file does not exist.
   */
  delete(storageRef: string): Promise<void>;
}
