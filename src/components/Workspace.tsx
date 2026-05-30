"use client";

import { useEffect, useCallback, useRef, useState } from "react";
import { signIn, signOut } from "next-auth/react";
import { useDocuments } from "@/hooks/useDocuments";
import { MarkdownEditor } from "@/components/MarkdownEditor";
import { DocumentList } from "@/components/DocumentList";
import { SignInModal } from "@/components/SignInModal";
import type { Session } from "next-auth";

interface WorkspaceProps {
  user: Session["user"] | null;
}

const AUTOSAVE_DELAY_MS = 1200;
const SCRATCH_STORAGE_KEY = "md-scratchpad";
const SCRATCH_DEFAULT = `# Welcome to Markdown Workspace

Start writing here. Changes are **auto-saved locally** in your browser.

## Features

- **Live split-view** with synchronized scrolling
- GitHub Flavoured Markdown — tables, task lists, strikethrough
- Syntax-highlighted code blocks
- Tags to organize documents
- Dark mode
- Sign in to persist, share, and access across devices

\`\`\`typescript
const greet = (name: string) => \`Hello, \${name}!\`;
console.log(greet("World"));
\`\`\`

| Column A | Column B | Column C |
|----------|----------|----------|
| One      | Two      | Three    |

- [x] Write in Markdown
- [x] View live preview
- [ ] Sign in to save

> Your scratchpad is saved in this browser automatically.
`;

// ── Dark mode hook ────────────────────────────────────────────────────────────
function useDarkMode() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("md-dark");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial = stored !== null ? stored === "true" : prefersDark;
    setDark(initial);
    document.documentElement.classList.toggle("dark", initial);
  }, []);

  function toggle() {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("md-dark", String(next));
      return next;
    });
  }

  return { dark, toggle };
}

// ── Local-cache autosave hook ─────────────────────────────────────────────────
function useScratchpad() {
  const [content, setContent] = useState(SCRATCH_DEFAULT);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(SCRATCH_STORAGE_KEY);
      if (stored !== null) setContent(stored);
    } catch {}
  }, []);

  function update(value: string) {
    setContent(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      try {
        localStorage.setItem(SCRATCH_STORAGE_KEY, value);
        setSavedAt(new Date());
      } catch {}
    }, 600);
  }

  return { content, update, savedAt };
}

export function Workspace({ user }: WorkspaceProps) {
  const isAuthenticated = !!user;
  const { dark, toggle: toggleDark } = useDarkMode();
  const scratch = useScratchpad();

  const {
    documents,
    activeDocument,
    isLoading,
    isSaving,
    error,
    fetchDocuments,
    openDocument,
    createDocument,
    updateDocument,
    deleteDocument,
    clearError,
  } = useDocuments();

  const [editorContent, setEditorContent] = useState("");
  const [newDocTitle, setNewDocTitle] = useState("");
  const [showNewDocForm, setShowNewDocForm] = useState(false);
  const [showSignInModal, setShowSignInModal] = useState(false);
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<string>("");

  useEffect(() => {
    if (isAuthenticated) fetchDocuments();
  }, [isAuthenticated, fetchDocuments]);

  useEffect(() => {
    if (activeDocument) {
      setEditorContent(activeDocument.content);
      lastSavedRef.current = activeDocument.content;
    }
  }, [activeDocument?.id]);

  const requireAuth = useCallback((action: () => void) => {
    if (!isAuthenticated) { setShowSignInModal(true); return; }
    action();
  }, [isAuthenticated]);

  const scheduleAutosave = useCallback((content: string) => {
    if (!activeDocument) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(async () => {
      if (content === lastSavedRef.current) return;
      await updateDocument(activeDocument.id, { content });
      lastSavedRef.current = content;
    }, AUTOSAVE_DELAY_MS);
  }, [activeDocument, updateDocument]);

  function handleEditorChange(value: string) {
    setEditorContent(value);
    scheduleAutosave(value);
  }

  async function handleCreateDocument(e: React.FormEvent) {
    e.preventDefault();
    const title = newDocTitle.trim();
    if (!title) return;
    setNewDocTitle("");
    setShowNewDocForm(false);
    await createDocument(title);
  }

  async function handleDeleteDocument(id: string) {
    if (!confirm("Delete this document? This action cannot be undone.")) return;
    await deleteDocument(id);
  }

  const filteredDocuments = filterTag
    ? documents.filter((d) => d.tags.includes(filterTag))
    : documents;

  // Autosave indicator
  const savingBadge = isSaving ? (
    <span className="flex items-center gap-1.5 text-xs text-gray-400">
      <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
      </svg>
      Saving…
    </span>
  ) : scratch.savedAt && !isAuthenticated ? (
    <span className="text-xs text-gray-400 dark:text-gray-500">
      Local save {scratch.savedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
    </span>
  ) : null;

  return (
    <div className="flex h-screen flex-col bg-gray-50 dark:bg-gray-950">
      {/* ── Header ── */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600">
            <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" />
            </svg>
          </div>
          <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">
            Markdown Workspace
          </span>
        </div>

        <div className="flex items-center gap-2">
          {savingBadge}

          {/* Dark mode toggle */}
          <button
            onClick={toggleDark}
            title={dark ? "Light mode" : "Dark mode"}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200"
          >
            {dark ? (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
              </svg>
            ) : (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
              </svg>
            )}
          </button>

          {isAuthenticated ? (
            <>
              {user?.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.image} alt={user.name ?? "avatar"} className="h-8 w-8 rounded-full border border-gray-200 dark:border-gray-600" />
              )}
              <span className="hidden text-xs text-gray-500 dark:text-gray-400 sm:block">{user?.name}</span>
              <button onClick={() => signOut({ callbackUrl: "/" })} className="btn-secondary py-1.5 text-xs">
                Sign out
              </button>
            </>
          ) : (
            <button onClick={() => setShowSignInModal(true)} className="btn-primary py-1.5 text-xs">
              Sign in to save
            </button>
          )}
        </div>
      </header>

      {/* ── Body ── */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="flex w-64 shrink-0 flex-col border-r border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-gray-800">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
              {isAuthenticated ? "My Documents" : "Documents"}
            </span>
            <button
              onClick={() => requireAuth(() => setShowNewDocForm((v) => !v))}
              title={isAuthenticated ? "New document" : "Sign in to create"}
              className="flex h-6 w-6 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-indigo-600 dark:hover:bg-gray-800"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
            </button>
          </div>

          {showNewDocForm && isAuthenticated && (
            <form onSubmit={handleCreateDocument} className="border-b border-gray-100 p-3 dark:border-gray-800">
              <input
                type="text"
                value={newDocTitle}
                onChange={(e) => setNewDocTitle(e.target.value)}
                placeholder="Document title…"
                className="input-field mb-2 text-xs"
                autoFocus
              />
              <div className="flex gap-2">
                <button type="submit" className="btn-primary flex-1 py-1.5 text-xs">Create</button>
                <button
                  type="button"
                  onClick={() => { setShowNewDocForm(false); setNewDocTitle(""); }}
                  className="btn-secondary flex-1 py-1.5 text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="flex-1 overflow-y-auto">
            {!isAuthenticated ? (
              <div className="flex flex-col items-center px-4 py-8 text-center">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 dark:bg-indigo-950">
                  <svg className="h-5 w-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                  </svg>
                </div>
                <p className="mb-1 text-xs font-medium text-gray-600 dark:text-gray-400">Save your work</p>
                <p className="mb-4 text-xs leading-relaxed text-gray-400 dark:text-gray-500">
                  Sign in to persist documents, add tags, and share links.
                </p>
                <button onClick={() => setShowSignInModal(true)} className="btn-primary w-full py-1.5 text-xs">
                  Sign in
                </button>
              </div>
            ) : isLoading && documents.length === 0 ? (
              <div className="flex items-center justify-center py-12">
                <svg className="h-5 w-5 animate-spin text-gray-300" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
              </div>
            ) : (
              <DocumentList
                documents={filteredDocuments}
                activeId={activeDocument?.id ?? null}
                filterTag={filterTag}
                onOpen={openDocument}
                onDelete={handleDeleteDocument}
                onFilterTag={setFilterTag}
              />
            )}
          </div>
        </aside>

        {/* Editor */}
        <main className="flex flex-1 flex-col overflow-hidden">
          {error && (
            <div className="flex items-center justify-between border-b border-red-100 bg-red-50 px-4 py-2 dark:border-red-900 dark:bg-red-950">
              <span className="text-sm text-red-600 dark:text-red-400">{error}</span>
              <button onClick={clearError} className="text-red-400 hover:text-red-600">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}

          {isAuthenticated ? (
            activeDocument ? (
              <MarkdownEditor
                key={activeDocument.id}
                title={activeDocument.title}
                content={editorContent}
                wordCount={activeDocument.wordCount}
                tags={activeDocument.tags}
                isPublic={activeDocument.isPublic}
                onChange={handleEditorChange}
                onTitleChange={(t) => updateDocument(activeDocument.id, { title: t })}
                onTagsChange={(tags) => updateDocument(activeDocument.id, { tags })}
                onPublicChange={(isPublic) => updateDocument(activeDocument.id, { isPublic })}
              />
            ) : (
              <AuthEmptyState onNewDocument={() => setShowNewDocForm(true)} />
            )
          ) : (
            <MarkdownEditor
              title="Scratchpad"
              content={scratch.content}
              wordCount={0}
              isScratchpad
              onChange={scratch.update}
              onTitleChange={() => {}}
              onSignInToSave={() => setShowSignInModal(true)}
            />
          )}
        </main>
      </div>

      {showSignInModal && (
        <SignInModal
          onClose={() => setShowSignInModal(false)}
          onSignIn={() => signIn("google", { callbackUrl: "/" })}
        />
      )}
    </div>
  );
}

function AuthEmptyState({ onNewDocument }: { onNewDocument: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100 dark:bg-gray-800">
        <svg className="h-8 w-8 text-gray-300 dark:text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
        </svg>
      </div>
      <p className="mb-1 text-sm font-medium text-gray-500 dark:text-gray-400">No document open</p>
      <p className="mb-4 text-xs text-gray-400 dark:text-gray-500">Select one from the sidebar or create a new one.</p>
      <button onClick={onNewDocument} className="btn-primary text-xs">New Document</button>
    </div>
  );
}
