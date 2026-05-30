"use client";

import type { DocumentMeta } from "@/types/document";

interface DocumentListProps {
  documents: DocumentMeta[];
  activeId: string | null;
  filterTag: string | null;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onFilterTag: (tag: string | null) => void;
}

function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays > 7) return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  if (diffDays > 0) return `${diffDays}d ago`;
  if (diffHours > 0) return `${diffHours}h ago`;
  if (diffMins > 0) return `${diffMins}m ago`;
  return "Just now";
}

const TAG_COLORS = [
  "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
  "bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400",
  "bg-green-50 text-green-600 dark:bg-green-950 dark:text-green-400",
  "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
  "bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-400",
];

function tagColor(tag: string) {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) hash = (hash * 31 + tag.charCodeAt(i)) & 0xffff;
  return TAG_COLORS[hash % TAG_COLORS.length];
}

export function DocumentList({
  documents,
  activeId,
  filterTag,
  onOpen,
  onDelete,
  onFilterTag,
}: DocumentListProps) {
  if (documents.length === 0) {
    return (
      <p className="px-4 py-6 text-center text-xs text-gray-400 dark:text-gray-600">
        {filterTag ? `No documents tagged #${filterTag}.` : "No documents yet. Create one to get started."}
      </p>
    );
  }

  return (
    <>
      {filterTag && (
        <div className="flex items-center gap-2 border-b border-gray-100 px-3 py-2 dark:border-gray-800">
          <span className="text-xs text-gray-500 dark:text-gray-400">Filtered by</span>
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            #{filterTag}
          </span>
          <button
            onClick={() => onFilterTag(null)}
            className="ml-auto text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            title="Clear filter"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      <ul className="divide-y divide-gray-50 py-1 dark:divide-gray-800/50">
        {documents.map((doc) => (
          <li
            key={doc.id}
            className={`group relative flex cursor-pointer flex-col gap-1 px-3 py-2.5 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800 ${
              activeId === doc.id
                ? "bg-indigo-50 hover:bg-indigo-50 dark:bg-indigo-950 dark:hover:bg-indigo-950"
                : ""
            }`}
            onClick={() => onOpen(doc.id)}
          >
            <div className="flex items-start">
              <p className={`min-w-0 flex-1 truncate text-sm font-medium ${
                activeId === doc.id
                  ? "text-indigo-700 dark:text-indigo-300"
                  : "text-gray-800 dark:text-gray-200"
              }`}>
                {doc.title}
              </p>

              <div className="flex items-center gap-1">
                {doc.isPublic && (
                  <span title="Public" className="text-green-400">
                    <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
                    </svg>
                  </span>
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); onDelete(doc.id); }}
                  className="rounded p-1 text-gray-300 opacity-0 transition-all hover:bg-red-50 hover:text-red-500 group-hover:opacity-100 dark:hover:bg-red-950"
                  title="Delete"
                  aria-label={`Delete ${doc.title}`}
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs text-gray-400 dark:text-gray-500">
                <span>{doc.wordCount.toLocaleString()}w</span>
                <span>·</span>
                <span>{formatRelativeTime(doc.updatedAt)}</span>
              </p>
            </div>

            {doc.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {doc.tags.map((tag) => (
                  <button
                    key={tag}
                    onClick={(e) => { e.stopPropagation(); onFilterTag(tag); }}
                    className={`rounded-full px-1.5 py-0.5 text-xs font-medium transition-opacity hover:opacity-80 ${tagColor(tag)}`}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
