"use client";

import { useState, useCallback } from "react";
import type { DocumentMeta, DocumentWithContent } from "@/types/document";

interface UpdatePayload {
  title?: string;
  content?: string;
  tags?: string[];
  isPublic?: boolean;
}

interface UseDocumentsReturn {
  documents: DocumentMeta[];
  activeDocument: DocumentWithContent | null;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  fetchDocuments: () => Promise<void>;
  openDocument: (id: string) => Promise<void>;
  createDocument: (title: string, content?: string) => Promise<DocumentMeta | null>;
  updateDocument: (id: string, data: UpdatePayload) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;
  clearError: () => void;
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: "same-origin", ...init });
  const json = await res.json().catch(() => ({})) as Record<string, unknown>;
  if (!res.ok) throw new Error((json.error as string) ?? "Request failed");
  return json as T;
}

export function useDocuments(): UseDocumentsReturn {
  const [documents, setDocuments] = useState<DocumentMeta[]>([]);
  const [activeDocument, setActiveDocument] = useState<DocumentWithContent | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ documents: DocumentMeta[] }>("/api/documents");
      setDocuments(data.documents);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const openDocument = useCallback(async (id: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch<DocumentWithContent>(`/api/documents?id=${encodeURIComponent(id)}`);
      setActiveDocument(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createDocument = useCallback(async (title: string, content = ""): Promise<DocumentMeta | null> => {
    setIsSaving(true);
    setError(null);
    try {
      const data = await apiFetch<{ document: DocumentMeta; content: string }>("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content, tags: [], isPublic: false }),
      });
      setDocuments((prev) => [data.document, ...prev]);
      setActiveDocument({ ...data.document, content: data.content });
      return data.document;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
      return null;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const updateDocument = useCallback(async (id: string, payload: UpdatePayload) => {
    setIsSaving(true);
    setError(null);
    try {
      const data = await apiFetch<{ document: DocumentMeta }>("/api/documents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...payload }),
      });
      setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, ...data.document } : d)));
      setActiveDocument((prev) => (prev?.id === id ? { ...prev, ...data.document } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsSaving(false);
    }
  }, []);

  const deleteDocument = useCallback(async (id: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await apiFetch("/api/documents", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      setActiveDocument((prev) => (prev?.id === id ? null : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { documents, activeDocument, isLoading, isSaving, error, fetchDocuments, openDocument, createDocument, updateDocument, deleteDocument, clearError };
}
