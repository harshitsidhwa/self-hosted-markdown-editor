export interface DocumentMeta {
  id: string;
  title: string;
  slug: string;
  wordCount: number;
  tags: string[];
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentWithContent extends DocumentMeta {
  content: string;
}
