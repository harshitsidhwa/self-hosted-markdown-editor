"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { TagInput } from "@/components/TagInput";

interface MarkdownEditorProps {
  title: string;
  content: string;
  wordCount: number;
  tags?: string[];
  isPublic?: boolean;
  isReadOnly?: boolean;
  isScratchpad?: boolean;
  onChange: (content: string) => void;
  onTitleChange: (title: string) => void;
  onTagsChange?: (tags: string[]) => void;
  onPublicChange?: (isPublic: boolean) => void;
  onSignInToSave?: () => void;
}

type ViewMode = "edit" | "preview" | "split";

export function MarkdownEditor({
  title,
  content,
  wordCount,
  tags = [],
  isPublic = false,
  isReadOnly = false,
  isScratchpad = false,
  onChange,
  onTitleChange,
  onTagsChange,
  onPublicChange,
  onSignInToSave,
}: MarkdownEditorProps) {
  const [mode, setMode] = useState<ViewMode>("split");
  const [localTitle, setLocalTitle] = useState(title);
  const titleDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const isSyncingEditor = useRef(false);
  const isSyncingPreview = useRef(false);

  useEffect(() => { setLocalTitle(title); }, [title]);

  // ── Sync scroll ──────────────────────────────────────────────────────────
  function onEditorScroll() {
    if (isSyncingEditor.current) return;
    const ed = editorRef.current;
    const pr = previewRef.current;
    if (!ed || !pr) return;
    const ratio = ed.scrollTop / (ed.scrollHeight - ed.clientHeight || 1);
    isSyncingPreview.current = true;
    pr.scrollTop = ratio * (pr.scrollHeight - pr.clientHeight);
    requestAnimationFrame(() => { isSyncingPreview.current = false; });
  }

  function onPreviewScroll() {
    if (isSyncingPreview.current) return;
    const ed = editorRef.current;
    const pr = previewRef.current;
    if (!ed || !pr) return;
    const ratio = pr.scrollTop / (pr.scrollHeight - pr.clientHeight || 1);
    isSyncingEditor.current = true;
    ed.scrollTop = ratio * (ed.scrollHeight - ed.clientHeight);
    requestAnimationFrame(() => { isSyncingEditor.current = false; });
  }

  function handleTitleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setLocalTitle(value);
    if (titleDebounceRef.current) clearTimeout(titleDebounceRef.current);
    titleDebounceRef.current = setTimeout(() => {
      if (value.trim()) onTitleChange(value.trim());
    }, 800);
  }

  const handleTabKey = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Tab") {
        e.preventDefault();
        const ta = e.currentTarget;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const next = content.substring(0, start) + "  " + content.substring(end);
        onChange(next);
        requestAnimationFrame(() => { ta.selectionStart = start + 2; ta.selectionEnd = start + 2; });
      }
    },
    [content, onChange]
  );

  const liveWordCount = content.trim().split(/\s+/).filter((w) => w.length > 0).length;
  const displayWordCount = isScratchpad ? liveWordCount : wordCount;

  const viewModes: { label: string; value: ViewMode }[] = [
    { label: "Edit", value: "edit" },
    { label: "Split", value: "split" },
    { label: "Preview", value: "preview" },
  ];

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* ── Doc header ── */}
      <div className="flex flex-col border-b border-gray-200 bg-white px-6 py-3 dark:border-gray-700 dark:bg-gray-900">
        {/* Title row */}
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={localTitle}
            onChange={handleTitleChange}
            readOnly={isReadOnly || isScratchpad}
            className="min-w-0 flex-1 bg-transparent text-lg font-semibold text-gray-900 outline-none placeholder-gray-300 dark:text-gray-100 dark:placeholder-gray-600"
            placeholder={isScratchpad ? "Scratchpad (unsaved)" : "Untitled"}
          />

          <div className="flex shrink-0 items-center gap-2">
            {/* Share/public toggle — auth'd docs only */}
            {onPublicChange && !isScratchpad && (
              <button
                onClick={() => onPublicChange(!isPublic)}
                title={isPublic ? "Make private" : "Make public (shareable link)"}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  isPublic
                    ? "border-green-200 bg-green-50 text-green-700 dark:border-green-800 dark:bg-green-950 dark:text-green-300"
                    : "border-gray-200 bg-gray-50 text-gray-500 hover:border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400"
                }`}
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  {isPublic ? (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                  )}
                </svg>
                {isPublic ? "Public" : "Private"}
              </button>
            )}

            {/* Scratchpad save prompt */}
            {isScratchpad && onSignInToSave && (
              <button
                onClick={onSignInToSave}
                className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-400"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                </svg>
                Sign in to save
              </button>
            )}

            <span className="text-xs text-gray-400 dark:text-gray-500">
              {displayWordCount.toLocaleString()} words
            </span>

            {/* View mode switcher */}
            <div className="flex rounded-lg border border-gray-200 bg-gray-50 p-0.5 dark:border-gray-700 dark:bg-gray-800">
              {viewModes.map(({ label, value }) => (
                <button
                  key={value}
                  onClick={() => setMode(value)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    mode === value
                      ? "bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-gray-100"
                      : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tags row */}
        <div className="mt-2">
          <TagInput
            tags={tags}
            onChange={(t) => onTagsChange?.(t)}
            readOnly={isReadOnly || isScratchpad}
          />
        </div>
      </div>

      {/* ── Panes ── */}
      <div className="flex flex-1 overflow-hidden">
        {(mode === "edit" || mode === "split") && (
          <div className={`flex flex-col overflow-hidden ${mode === "split" ? "w-1/2 border-r border-gray-200 dark:border-gray-700" : "w-full"}`}>
            <textarea
              ref={editorRef}
              value={content}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleTabKey}
              onScroll={mode === "split" ? onEditorScroll : undefined}
              readOnly={isReadOnly}
              spellCheck={false}
              className="md-editor flex-1 resize-none bg-white p-6 text-gray-800 outline-none placeholder-gray-300 dark:bg-gray-900 dark:text-gray-200 dark:placeholder-gray-700"
              placeholder="Start writing in Markdown…"
            />
          </div>
        )}

        {(mode === "preview" || mode === "split") && (
          <div
            ref={previewRef}
            onScroll={mode === "split" ? onPreviewScroll : undefined}
            className={`overflow-y-auto bg-white dark:bg-gray-900 ${mode === "split" ? "w-1/2" : "w-full"}`}
          >
            <div className="prose prose-gray prose-sm max-w-none p-6 dark:prose-invert sm:prose-base">
              {content.trim() ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
                  {content}
                </ReactMarkdown>
              ) : (
                <p className="italic text-gray-300 dark:text-gray-600">Nothing to preview yet.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
