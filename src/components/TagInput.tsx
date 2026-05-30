"use client";

import { useState, useRef, KeyboardEvent } from "react";

interface TagInputProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  readOnly?: boolean;
}

export function TagInput({ tags, onChange, readOnly = false }: TagInputProps) {
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function addTag(raw: string) {
    const tag = raw.trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32);
    if (!tag || tags.includes(tag) || tags.length >= 10) return;
    onChange([...tags, tag]);
    setInput("");
  }

  function removeTag(tag: string) {
    onChange(tags.filter((t) => t !== tag));
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === "," || e.key === " ") {
      e.preventDefault();
      addTag(input);
    } else if (e.key === "Backspace" && input === "" && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    }
  }

  const TAG_COLORS = [
    "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
    "bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300",
    "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300",
    "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  ];

  return (
    <div
      className="flex min-h-7 flex-wrap items-center gap-1.5"
      onClick={() => inputRef.current?.focus()}
    >
      {tags.map((tag, i) => (
        <span
          key={tag}
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${TAG_COLORS[i % TAG_COLORS.length]}`}
        >
          #{tag}
          {!readOnly && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); removeTag(tag); }}
              className="ml-0.5 rounded-full opacity-60 hover:opacity-100"
              aria-label={`Remove tag ${tag}`}
            >
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </span>
      ))}

      {!readOnly && tags.length < 10 && (
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => { if (input.trim()) addTag(input); }}
          placeholder={tags.length === 0 ? "Add tags…" : ""}
          className="min-w-16 flex-1 bg-transparent text-xs text-gray-500 outline-none placeholder-gray-300 dark:text-gray-400 dark:placeholder-gray-600"
        />
      )}
    </div>
  );
}
